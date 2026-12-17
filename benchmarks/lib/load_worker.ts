import { createRequire } from 'node:module'
import { parentPort, workerData } from 'node:worker_threads'
import type { BenchCodec } from './bench_codec.ts'
import { createCaller } from './transport.ts'

export type LoadWorkerConfig = {
    codecPath: string
    address: string
    weights: Record<string, number>
    users: number
    connections: number
    thinkTimeMs: number
    measureStartEpochMs: number
    endEpochMs: number
}

export type LoadWorkerResult = {
    ok: number
    errors: number
    errorSample?: string
    bytesReceived: number
    latencies: Float64Array<ArrayBuffer>
}

const config = workerData as LoadWorkerConfig
const { benchCodec } = createRequire(import.meta.url)(config.codecPath) as {
    benchCodec: BenchCodec
}

const epochNow = () => performance.timeOrigin + performance.now()

const targets = Object.entries(config.weights).map(([name, weight]) => {
    const method = benchCodec.methods[name]!

    return {
        name,
        weight,
        path: `/${benchCodec.servicePath}/${name}`,
        method,
        request: Buffer.from(method.requestSerialize(benchCodec.requests[name])),
        checked: false,
    }
})
const totalWeight = targets.reduce((total, target) => total + target.weight, 0)

const pickTarget = function () {
    let draw = Math.random() * totalWeight

    for (const target of targets) {
        draw -= target.weight

        if (draw < 0) {
            return target
        }
    }

    return targets[targets.length - 1]!
}

const callers = Array.from({ length: config.connections }, () =>
    createCaller(benchCodec.transport, config.address)
)

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const latencies: number[] = []
let ok = 0
let errors = 0
let errorSample: string | undefined
let bytesReceived = 0

const runUser = async function (index: number) {
    const caller = callers[index % callers.length]!

    if (config.thinkTimeMs > 0) {
        await sleep(Math.random() * config.thinkTimeMs)
    }

    while (epochNow() < config.endEpochMs) {
        const target = pickTarget()
        const startedAt = epochNow()

        try {
            const response = await caller.call(target.path, target.request)
            const endedAt = epochNow()

            if (!target.checked) {
                target.method.responseDeserialize(response)
                target.checked = true
            }

            if (startedAt >= config.measureStartEpochMs && endedAt <= config.endEpochMs) {
                latencies.push(endedAt - startedAt)
                bytesReceived += response.length
                ok++
            }
        } catch (error) {
            if (
                startedAt >= config.measureStartEpochMs &&
                epochNow() <= config.endEpochMs
            ) {
                errors++
                errorSample ??= String(error)
            }
        }

        if (config.thinkTimeMs > 0) {
            await sleep(config.thinkTimeMs * (0.5 + Math.random()))
        }
    }
}

await Promise.all(Array.from({ length: config.users }, (_, index) => runUser(index)))

for (const caller of callers) {
    caller.close()
}

const result: LoadWorkerResult = {
    ok,
    errors,
    errorSample,
    bytesReceived,
    latencies: Float64Array.from(latencies),
}

parentPort!.postMessage(result, [result.latencies.buffer])
