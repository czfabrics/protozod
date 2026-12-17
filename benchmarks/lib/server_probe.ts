declare global {
    var __benchModuleStart: number | undefined
}

export type ServerStartupTimings = {
    bootstrapMs: number
    moduleLoadMs: number
    servicesSetupMs: number
    listenMs: number
    totalMs: number
}

export type ServerStats = {
    memory: NodeJS.MemoryUsage
    cpu: NodeJS.CpuUsage
}

const getStats = function (): ServerStats {
    return { memory: process.memoryUsage(), cpu: process.cpuUsage() }
}

export const startServerProbe = function () {
    const moduleStart = globalThis.__benchModuleStart ?? 0
    const moduleLoaded = performance.now()
    let servicesReady = moduleLoaded

    process.on('message', (message: { type: string }) => {
        if (message.type === 'stats') {
            process.send?.({ type: 'stats', stats: getStats() })
        }

        if (message.type === 'stop') {
            process.exit(0)
        }
    })

    return {
        markServicesReady() {
            servicesReady = performance.now()
        },
        reportListening(port: number) {
            const listening = performance.now()
            const timings: ServerStartupTimings = {
                bootstrapMs: moduleStart,
                moduleLoadMs: moduleLoaded - moduleStart,
                servicesSetupMs: servicesReady - moduleLoaded,
                listenMs: listening - servicesReady,
                totalMs: listening,
            }

            process.send?.({ type: 'ready', port, timings, stats: getStats() })
        },
    }
}
