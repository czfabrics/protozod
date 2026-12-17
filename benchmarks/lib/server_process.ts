import { fork, type ChildProcess } from 'node:child_process'
import path from 'node:path'
import type { ServerStartupTimings, ServerStats } from './server_probe.ts'
import type { Variant } from './variants.ts'

export type ServerReady = {
    port: number
    timings: ServerStartupTimings
    stats: ServerStats
    wallMs: number
}

export type RunningServer = {
    ready: ServerReady
    requestStats(): Promise<ServerStats>
    stop(): Promise<void>
}

export const startServer = async function (
    variant: Variant,
    copies: number
): Promise<RunningServer> {
    const startedAt = performance.now()
    const child: ChildProcess = fork(path.join(variant.dir, '.out', 'server.cjs'), [], {
        cwd: variant.dir,
        env: {
            ...process.env,
            ...variant.serverEnv,
            BENCH_SERVICE_COPIES: String(copies),
        },
        stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    })
    const pendingStats: {
        resolve: (stats: ServerStats) => void
        reject: (error: Error) => void
    }[] = []
    const exited = new Promise<void>((resolve) =>
        child.once('exit', (code) => {
            for (const pending of pendingStats.splice(0)) {
                pending.reject(new Error(`${variant.name} server exited with ${code}`))
            }

            resolve()
        })
    )

    const ready = await new Promise<ServerReady>((resolve, reject) => {
        child.once('exit', (code) =>
            reject(new Error(`${variant.name} server exited with ${code}`))
        )
        child.on(
            'message',
            (message: { type: string; stats: ServerStats } & ServerReady) => {
                if (message.type === 'ready') {
                    resolve({ ...message, wallMs: performance.now() - startedAt })
                }

                if (message.type === 'stats') {
                    pendingStats.shift()?.resolve(message.stats)
                }
            }
        )
    })

    return {
        ready,
        requestStats() {
            return new Promise((resolve, reject) => {
                if (child.exitCode !== null || child.signalCode !== null) {
                    reject(new Error(`${variant.name} server has exited`))

                    return
                }

                pendingStats.push({ resolve, reject })
                child.send({ type: 'stats' })
            })
        },
        async stop() {
            child.kill('SIGKILL')
            await exited
        },
    }
}
