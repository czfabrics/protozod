import { fork, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'
import zlib from 'node:zlib'
import type { BenchCodec } from './lib/bench_codec.ts'
import type { LoadConfig, LoadResult } from './lib/load.ts'
import type { MicroResult } from './lib/micro.ts'
import { renderReport, type BenchResults, type LoadRun } from './lib/report.ts'
import type { ServerStats } from './lib/server_probe.ts'
import { startServer } from './lib/server_process.ts'
import { summarize } from './lib/stats.ts'
import { createCaller, type Caller } from './lib/transport.ts'
import { BENCHMARKS_DIR, CODECS, VARIANTS, type Variant } from './lib/variants.ts'

const PHASES = ['install', 'build', 'startup', 'micro', 'load'] as const

const MIXED_WEIGHTS = { GetProduct: 60, ListProducts: 25, CreateOrder: 15 }

const { values: flags } = parseArgs({
    options: {
        quick: { type: 'boolean', default: false },
        only: { type: 'string', default: PHASES.join(',') },
        variants: { type: 'string', default: VARIANTS.map(({ name }) => name).join(',') },
        codecs: { type: 'string', default: CODECS.map(({ name }) => name).join(',') },
        copies: { type: 'string' },
        'build-runs': { type: 'string' },
        'startup-runs': { type: 'string' },
        'micro-budget': { type: 'string' },
        scenarios: {
            type: 'string',
            default: 'GetProduct,ListProducts,CreateOrder,Mixed',
        },
        users: { type: 'string' },
        duration: { type: 'string' },
        warmup: { type: 'string' },
        workers: { type: 'string', default: '3' },
        connections: { type: 'string', default: '4' },
        'sim-users': { type: 'string' },
        'think-time': { type: 'string', default: '100' },
    },
})

const pick = (value: string | undefined, normal: string, quick: string) =>
    value ?? (flags.quick ? quick : normal)
const numbers = (value: string) => value.split(',').filter(Boolean).map(Number)

const settings = {
    phases: new Set(flags.only.split(',')),
    variants: flags.variants
        .split(',')
        .flatMap((name) => VARIANTS.filter((variant) => variant.name === name)),
    codecs: flags.codecs
        .split(',')
        .flatMap((name) => CODECS.filter((codec) => codec.name === name)),
    copies: [...new Set([1, ...numbers(pick(flags.copies, '1,25', '1'))])].sort(
        (a, b) => b - a
    ),
    buildRuns: Number(pick(flags['build-runs'], '3', '1')),
    startupRuns: Number(pick(flags['startup-runs'], '10', '3')),
    microBudgetMs: Number(pick(flags['micro-budget'], '1000', '300')),
    scenarios: flags.scenarios.split(',').filter(Boolean),
    users: numbers(pick(flags.users, '1,16,64,256', '1,32')),
    durationMs: Number(pick(flags.duration, '10000', '3000')),
    warmupMs: Number(pick(flags.warmup, '2000', '1000')),
    workers: Number(flags.workers),
    connections: Number(flags.connections),
    simUsers: Number(pick(flags['sim-users'], '500', '200')),
    thinkTimeMs: Number(flags['think-time']),
}

const log = (message: string) => process.stderr.write(`${message}\n`)

const runStep = function (
    variant: Pick<Variant, 'name' | 'dir'>,
    command: string,
    args: string[],
    copies: number
): number {
    const startedAt = performance.now()
    const result = spawnSync(command, args, {
        cwd: variant.dir,
        env: { ...process.env, BENCH_SERVICE_COPIES: String(copies) },
        encoding: 'utf8',
    })
    const elapsedMs = performance.now() - startedAt

    if (result.status !== 0) {
        throw new Error(
            `${variant.name}: ${command} ${args.join(' ')} failed\n${result.stdout}${result.stderr}`
        )
    }

    return elapsedMs
}

const listFiles = function (target: string): string[] {
    if (!fs.existsSync(target)) {
        return []
    }

    if (fs.statSync(target).isFile()) {
        return [target]
    }

    return fs
        .readdirSync(target, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(entry.parentPath, entry.name))
}

const measureArtifacts = function (variant: Variant) {
    const generated = variant.generatedPaths.flatMap((generatedPath) =>
        listFiles(path.join(variant.dir, generatedPath))
    )
    const bundle = fs.readFileSync(path.join(variant.dir, '.out', 'server.cjs'))

    return {
        generatedFiles: generated.length,
        generatedBytes: generated.reduce(
            (total, file) => total + fs.statSync(file).size,
            0
        ),
        generatedLines: generated
            .filter((file) => /\.(ts|proto)$/.test(file))
            .reduce(
                (total, file) => total + fs.readFileSync(file, 'utf8').split('\n').length,
                0
            ),
        bundleBytes: bundle.length,
        bundleGzipBytes: zlib.gzipSync(bundle).length,
    }
}

const buildCodec = function (variant: Variant, copies: number) {
    runStep(
        variant,
        process.execPath,
        [
            path.join(BENCHMARKS_DIR, 'lib', 'bundle.ts'),
            variant.dir,
            'src/codec.ts',
            '.out/codec.cjs',
        ],
        copies
    )
}

const loadCodec = function (variant: Variant): BenchCodec {
    const require = createRequire(import.meta.url)
    const codecPath = path.join(variant.dir, '.out', 'codec.cjs')

    delete require.cache[codecPath]

    return (require(codecPath) as { benchCodec: BenchCodec }).benchCodec
}

const runInstallPhase = function (results: BenchResults) {
    for (const variant of settings.variants) {
        const nodeModules = path.join(variant.dir, 'node_modules')
        const packages = listFiles(nodeModules).filter((file) =>
            /node_modules\/(@[^/]+\/)?[^/@]+\/package\.json$/.test(file)
        )
        const kilobytes = Number(
            spawnSync('du', ['-sk', nodeModules], { encoding: 'utf8' }).stdout.split(
                '\t'
            )[0]
        )

        results.install[variant.name] = {
            packages: packages.length,
            bytes: kilobytes * 1024,
        }
    }
}

const prepared = new Set<string>()

const runBuildPhase = function (results: BenchResults, copies: number, runs: number) {
    for (const variant of settings.variants) {
        if (!prepared.has(variant.name)) {
            for (const step of variant.prepareSteps) {
                log(`prepare ${variant.name}: ${step.name}`)
                runStep(variant, step.command, step.args, copies)
            }

            prepared.add(variant.name)
        }

        const stepTimes: Record<string, number[]> = {}
        const totals: number[] = []

        for (let run = 0; run < runs; run++) {
            log(`build  ${variant.name} copies=${copies} run ${run + 1}/${runs}`)

            let total = 0

            for (const step of variant.buildSteps) {
                const elapsedMs = runStep(variant, step.command, step.args, copies)

                stepTimes[step.name] ??= []
                stepTimes[step.name].push(elapsedMs)
                total += elapsedMs
            }

            totals.push(total)
        }

        buildCodec(variant, copies)

        results.build[copies] ??= {}
        results.build[copies][variant.name] = {
            steps: Object.fromEntries(
                Object.entries(stepTimes).map(([name, times]) => [name, summarize(times)])
            ),
            total: summarize(totals),
            artifacts: measureArtifacts(variant),
        }
    }
}

const callOnce = async function (
    caller: Caller,
    requestPath: string,
    request: Buffer
): Promise<number> {
    const startedAt = performance.now()

    await caller.call(requestPath, request)

    return performance.now() - startedAt
}

const runStartupPhase = async function (results: BenchResults, copies: number) {
    for (const variant of settings.variants) {
        const codec = loadCodec(variant)
        const samples: Record<string, number[]> = {}
        const push = (name: string, value: number) => (samples[name] ??= []).push(value)

        for (let run = 0; run < settings.startupRuns; run++) {
            log(
                `start  ${variant.name} copies=${copies} run ${run + 1}/${settings.startupRuns}`
            )

            const server = await startServer(variant, copies)
            const { timings, stats, wallMs, port } = server.ready
            const caller = createCaller(codec.transport, `127.0.0.1:${port}`)

            push('wallToReadyMs', wallMs)

            for (const [name, value] of Object.entries(timings)) {
                push(name, value)
            }

            push('rssMb', stats.memory.rss / 1e6)
            push('heapUsedMb', stats.memory.heapUsed / 1e6)

            try {
                for (const [name, method] of Object.entries(codec.methods)) {
                    const request = Buffer.from(
                        method.requestSerialize(codec.requests[name])
                    )

                    push(
                        `firstCall:${name}`,
                        await callOnce(caller, `/${codec.servicePath}/${name}`, request)
                    )
                    push(
                        `secondCall:${name}`,
                        await callOnce(caller, `/${codec.servicePath}/${name}`, request)
                    )
                }
            } finally {
                caller.close()
                await server.stop()
            }
        }

        results.startup[copies] ??= {}
        results.startup[copies][variant.name] = Object.fromEntries(
            Object.entries(samples).map(([name, values]) => [name, summarize(values)])
        )
    }
}

const runMicro = function (results: BenchResults, name: string, codecPath: string) {
    log(`micro  ${name}`)

    const output = spawnSync(
        process.execPath,
        [
            path.join(BENCHMARKS_DIR, 'lib', 'micro.ts'),
            codecPath,
            String(settings.microBudgetMs),
        ],
        { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
    )

    if (output.status !== 0) {
        throw new Error(`${name} micro benchmark failed\n${output.stderr}`)
    }

    results.micro[name] = JSON.parse(output.stdout) as MicroResult
}

const runMicroPhase = function (results: BenchResults) {
    for (const variant of settings.variants) {
        runMicro(results, variant.name, path.join(variant.dir, '.out', 'codec.cjs'))
    }

    for (const codec of settings.codecs) {
        const codecPath = path.join(codec.dir, '.out', `${codec.name}.cjs`)

        runStep(codec, codec.generate.command, codec.generate.args, 1)
        runStep(
            codec,
            process.execPath,
            [
                path.join(BENCHMARKS_DIR, 'lib', 'bundle.ts'),
                codec.dir,
                codec.entry,
                codecPath,
            ],
            1
        )
        runMicro(results, codec.name, codecPath)
    }
}

const runLoad = async function (
    variant: Variant,
    scenario: Omit<LoadRun, 'variants'>,
    weights: Record<string, number>
): Promise<LoadRun['variants'][string]> {
    const server = await startServer(variant, 1)
    const config: LoadConfig = {
        codecPath: path.join(variant.dir, '.out', 'codec.cjs'),
        address: `127.0.0.1:${server.ready.port}`,
        weights,
        users: scenario.users,
        thinkTimeMs: scenario.thinkTimeMs,
        warmupMs: settings.warmupMs,
        durationMs: settings.durationMs,
        workers: settings.workers,
        connections: Math.min(settings.connections, scenario.users),
    }
    const load = fork(path.join(BENCHMARKS_DIR, 'lib', 'load.ts'), [], {
        env: { ...process.env, BENCH_LOAD_CONFIG: JSON.stringify(config) },
        stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    })

    let peakRss = 0
    let peakHeapUsed = 0
    let measuring = false
    let statsAtStart: Promise<ServerStats> | undefined
    let statsAtEnd: Promise<ServerStats> | undefined

    const sampler = setInterval(async () => {
        const stats = await server.requestStats().catch(() => undefined)

        if (stats !== undefined && measuring) {
            peakRss = Math.max(peakRss, stats.memory.rss)
            peakHeapUsed = Math.max(peakHeapUsed, stats.memory.heapUsed)
        }
    }, 250)

    let result: LoadResult
    let start: ServerStats
    let end: ServerStats

    try {
        result = await new Promise<LoadResult>((resolve, reject) => {
            load.on('message', (message: { type: string; result: LoadResult }) => {
                if (message.type === 'measure-start') {
                    measuring = true
                    statsAtStart = server.requestStats()
                }

                if (message.type === 'measure-end') {
                    statsAtEnd = server.requestStats()
                    statsAtEnd.then(
                        () => (measuring = false),
                        () => {}
                    )
                }

                if (message.type === 'result') {
                    statsAtEnd ??= server.requestStats()
                    resolve(message.result)
                }
            })
            load.once(
                'exit',
                (code) =>
                    code !== 0 && reject(new Error(`load generator exited with ${code}`))
            )
        })
        ;[start, end] = await Promise.all([statsAtStart!, statsAtEnd!])
    } finally {
        clearInterval(sampler)
        load.kill('SIGKILL')
        await server.stop()
    }

    const serverCpuSeconds =
        (end.cpu.user + end.cpu.system - start.cpu.user - start.cpu.system) / 1e6

    return {
        ...result,
        serverCpuPercent: (serverCpuSeconds / (settings.durationMs / 1000)) * 100,
        requestsPerServerCpuSecond: result.ok / serverCpuSeconds,
        serverPeakRssMb: peakRss / 1e6,
        serverPeakHeapUsedMb: peakHeapUsed / 1e6,
    }
}

const runLoadPhase = async function (results: BenchResults) {
    const scenarios: {
        run: Omit<LoadRun, 'variants'>
        weights: Record<string, number>
    }[] = []

    for (const scenario of settings.scenarios) {
        const weights = scenario === 'Mixed' ? MIXED_WEIGHTS : { [scenario]: 1 }

        for (const users of settings.users) {
            scenarios.push({ run: { scenario, users, thinkTimeMs: 0 }, weights })
        }
    }

    if (settings.simUsers > 0) {
        scenarios.push({
            run: {
                scenario: 'Mixed',
                users: settings.simUsers,
                thinkTimeMs: settings.thinkTimeMs,
            },
            weights: MIXED_WEIGHTS,
        })
    }

    for (const { run, weights } of scenarios) {
        const loadRun: LoadRun = { ...run, variants: {} }

        for (const variant of settings.variants) {
            log(
                `load   ${variant.name} ${run.scenario} users=${run.users} think=${run.thinkTimeMs}ms`
            )

            loadRun.variants[variant.name] = await runLoad(variant, run, weights)
        }

        results.load.push(loadRun)
    }
}

const readVersion = function (
    variant: Pick<Variant, 'dir'>,
    packageName: string
): string | undefined {
    const packageJsonPath = path.join(
        variant.dir,
        'node_modules',
        packageName,
        'package.json'
    )

    return fs.existsSync(packageJsonPath)
        ? (JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as { version: string })
              .version
        : undefined
}

const describe = (variant: Pick<Variant, 'name' | 'label' | 'dir'>) => ({
    name: variant.name,
    label: variant.label,
    versions: Object.fromEntries(
        [
            '@czfabrics/zod-to-proto',
            '@czfabrics/zod-grpc',
            'ts-proto',
            'protobufjs',
            'zod',
            'nice-grpc',
            'hono',
            '@hono/node-server',
            '@hono/zod-validator',
            'pbf',
            '@bufbuild/protobuf',
        ]
            .map((name) => [name, readVersion(variant, name)])
            .filter(([, version]) => version !== undefined)
    ),
})

const getCommit = function (): string {
    const git = (...args: string[]) =>
        spawnSync('git', args, { cwd: BENCHMARKS_DIR, encoding: 'utf8' }).stdout.trim()
    const isDirty = git('status', '--porcelain', '--', '../packages') !== ''

    return `${git('rev-parse', '--short', 'HEAD')}${isDirty ? '-dirty' : ''}`
}

const main = async function () {
    const results: BenchResults = {
        date: new Date().toISOString(),
        commit: getCommit(),
        environment: {
            node: process.version,
            os: `${os.type()} ${os.release()} ${os.arch()}`,
            cpu: os.cpus()[0]?.model ?? 'unknown',
            cores: os.cpus().length,
            memoryGb: Math.round(os.totalmem() / 1e9),
        },
        settings: { ...settings, phases: [...settings.phases] },
        variants: settings.variants.map(describe),
        codecs: settings.phases.has('micro') ? settings.codecs.map(describe) : [],
        install: {},
        build: {},
        startup: {},
        micro: {},
        load: [],
    }

    if (settings.phases.has('install')) {
        runInstallPhase(results)
    }

    const isMeasuringBuild = settings.phases.has('build')
    const copiesToBuild =
        isMeasuringBuild || settings.phases.has('startup') ? settings.copies : [1]

    for (const copies of copiesToBuild) {
        runBuildPhase(results, copies, isMeasuringBuild ? settings.buildRuns : 1)

        if (settings.phases.has('startup')) {
            await runStartupPhase(results, copies)
        }
    }

    if (!isMeasuringBuild) {
        results.build = {}
    }

    if (settings.phases.has('micro')) {
        runMicroPhase(results)
    }

    if (settings.phases.has('load')) {
        await runLoadPhase(results)
    }

    const resultsDir = path.join(BENCHMARKS_DIR, 'results')
    const stamp = results.date.replaceAll(':', '-').replace(/\..+$/, '')
    const report = renderReport(results)

    fs.mkdirSync(resultsDir, { recursive: true })
    fs.writeFileSync(
        path.join(resultsDir, `${stamp}.json`),
        JSON.stringify(results, null, 4)
    )
    fs.writeFileSync(path.join(resultsDir, `${stamp}.md`), report)

    process.stdout.write(report)
    log(`\nresults written to ${path.join(resultsDir, stamp)}.{json,md}`)
}

await main()
