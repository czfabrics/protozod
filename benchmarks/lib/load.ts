import { Worker } from 'node:worker_threads'
import type { LoadWorkerConfig, LoadWorkerResult } from './load_worker.ts'
import { percentile } from './stats.ts'

export type LoadConfig = {
    codecPath: string
    address: string
    weights: Record<string, number>
    users: number
    thinkTimeMs: number
    warmupMs: number
    durationMs: number
    workers: number
    connections: number
}

export type LoadResult = {
    ok: number
    errors: number
    errorSample?: string
    requestsPerSecond: number
    receivedMegabytesPerSecond: number
    latencyMs: {
        mean: number
        p50: number
        p90: number
        p99: number
        p999: number
        max: number
    }
    clientCpuPercent: number
}

const split = function (total: number, parts: number, index: number): number {
    return Math.floor(total / parts) + (index < total % parts ? 1 : 0)
}

const run = async function (config: LoadConfig): Promise<LoadResult> {
    const workerCount = Math.min(config.workers, config.users)
    const measureStartEpochMs = Date.now() + config.warmupMs
    const endEpochMs = measureStartEpochMs + config.durationMs

    setTimeout(() => process.send?.({ type: 'measure-start' }), config.warmupMs)
    setTimeout(
        () => process.send?.({ type: 'measure-end' }),
        config.warmupMs + config.durationMs
    )

    const cpuBefore = process.cpuUsage()

    const results = await Promise.all(
        Array.from({ length: workerCount }, (_, index) => {
            const workerConfig: LoadWorkerConfig = {
                codecPath: config.codecPath,
                address: config.address,
                weights: config.weights,
                users: split(config.users, workerCount, index),
                connections: Math.max(1, split(config.connections, workerCount, index)),
                thinkTimeMs: config.thinkTimeMs,
                measureStartEpochMs,
                endEpochMs,
            }
            const worker = new Worker(new URL('./load_worker.ts', import.meta.url), {
                workerData: workerConfig,
            })

            return new Promise<LoadWorkerResult>((resolve, reject) => {
                worker.once('message', resolve)
                worker.once('error', reject)
                worker.once('exit', (code) =>
                    reject(new Error(`load worker exited with ${code}`))
                )
            })
        })
    )

    const cpu = process.cpuUsage(cpuBefore)
    const wallMs = config.warmupMs + config.durationMs
    const latencies = Float64Array.from(
        results.flatMap((result) => [...result.latencies])
    ).sort()
    const ok = results.reduce((total, result) => total + result.ok, 0)
    const bytesReceived = results.reduce(
        (total, result) => total + result.bytesReceived,
        0
    )
    const seconds = config.durationMs / 1000

    return {
        ok,
        errors: results.reduce((total, result) => total + result.errors, 0),
        errorSample: results.find((result) => result.errorSample)?.errorSample,
        requestsPerSecond: ok / seconds,
        receivedMegabytesPerSecond: bytesReceived / 1e6 / seconds,
        latencyMs: {
            mean:
                latencies.reduce((total, value) => total + value, 0) /
                (latencies.length || 1),
            p50: percentile(latencies, 0.5),
            p90: percentile(latencies, 0.9),
            p99: percentile(latencies, 0.99),
            p999: percentile(latencies, 0.999),
            max: latencies[latencies.length - 1] ?? Number.NaN,
        },
        clientCpuPercent: ((cpu.user + cpu.system) / 1000 / wallMs) * 100,
    }
}

const result = await run(JSON.parse(process.env.BENCH_LOAD_CONFIG!) as LoadConfig)

process.send?.({ type: 'result', result })
process.disconnect?.()
