import type { LoadResult } from './load.ts'
import type { MicroResult } from './micro.ts'
import type { Summary } from './stats.ts'

export type LoadRun = {
    scenario: string
    users: number
    thinkTimeMs: number
    variants: Record<
        string,
        LoadResult & {
            serverCpuPercent: number
            requestsPerServerCpuSecond: number
            serverPeakRssMb: number
            serverPeakHeapUsedMb: number
        }
    >
}

type BuildResult = {
    steps: Record<string, Summary>
    total: Summary
    artifacts: {
        generatedFiles: number
        generatedBytes: number
        generatedLines: number
        bundleBytes: number
        bundleGzipBytes: number
    }
}

export type BenchResults = {
    date: string
    commit: string
    environment: Record<string, string | number>
    settings: Record<string, unknown>
    variants: { name: string; label: string; versions: Record<string, string> }[]
    codecs: { name: string; label: string; versions: Record<string, string> }[]
    install: Record<string, { packages: number; bytes: number }>
    build: Record<number, Record<string, BuildResult>>
    startup: Record<number, Record<string, Record<string, Summary>>>
    micro: Record<string, MicroResult>
    load: LoadRun[]
}

const MICRO_OPERATIONS: Record<string, string> = {
    serverPipeline: 'server: decode → validate → handler → validate → encode',
    serverDecodeRequest: 'server: decode request',
    serverValidateRequest: 'server: Zod-validate request',
    serverValidateResponse: 'server: Zod-validate response',
    serverEncodeResponse: 'server: encode response',
    clientEncodeRequest: 'client: encode request',
    clientDecodeResponse: 'client: decode response',
}

const STARTUP_ROWS: Record<string, string> = {
    wallToReadyMs: 'spawn → listening (wall)',
    bootstrapMs: '  node bootstrap + bundle parse',
    moduleLoadMs: '  bundle evaluation',
    servicesSetupMs: '  services setup',
    listenMs: '  listen',
    rssMb: 'RSS at ready (MB)',
    heapUsedMb: 'heap used at ready (MB)',
}

const format = function (value: number | null | undefined, digits = 1): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
        return '—'
    }

    return value.toLocaleString('en-US', {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
    })
}

const formatBytes = function (bytes: number | null | undefined): string {
    if (bytes === null || bytes === undefined) {
        return '—'
    }

    if (bytes < 1e3) {
        return `${bytes} B`
    }

    return bytes >= 1e6 ? `${format(bytes / 1e6, 2)} MB` : `${format(bytes / 1e3, 1)} kB`
}

const formatDuration = function (nanoseconds: number | null | undefined): string {
    if (nanoseconds === null || nanoseconds === undefined) {
        return '—'
    }

    return nanoseconds >= 1e6
        ? `${format(nanoseconds / 1e6, 2)} ms`
        : nanoseconds >= 1e3
          ? `${format(nanoseconds / 1e3, 2)} µs`
          : `${format(nanoseconds, 0)} ns`
}

const ratio = function (
    baseline: number | null | undefined,
    candidate: number | null | undefined
): string {
    if (!baseline || !candidate) {
        return '—'
    }

    return `${format(candidate / baseline, 2)}×`
}

const table = function (header: string[], rows: string[][], isText = false): string {
    return [
        `| ${header.join(' | ')} |`,
        `| ${header.map((_, index) => (index === 0 || isText ? ':--' : '--:')).join(' | ')} |`,
        ...rows.map((row) => `| ${row.join(' | ')} |`),
    ].join('\n')
}

const SUMMARY_USERS = 64

const renderSummary = function (results: BenchResults, microNames: string[]): string {
    const methods = Object.keys(results.micro[microNames[0]!]?.methods ?? {})
    const encoding = (name: string, method: string) => {
        const nsPerOp = results.micro[name]?.methods[method]?.nsPerOp

        return nsPerOp?.serverDecodeRequest && nsPerOp.serverEncodeResponse
            ? nsPerOp.serverDecodeRequest + nsPerOp.serverEncodeResponse
            : undefined
    }
    const transport = (name: string, method: string) => {
        const run = results.load.find(
            (load) =>
                load.scenario === method &&
                load.users === SUMMARY_USERS &&
                load.thinkTimeMs === 0
        )?.variants[name]
        const pipeline = results.micro[name]?.methods[method]?.nsPerOp.serverPipeline

        return run && pipeline
            ? 1e9 / run.requestsPerServerCpuSecond - pipeline
            : undefined
    }
    const summaryTable = (read: (name: string, method: string) => number | undefined) =>
        table(
            ['Method', ...microNames],
            methods.map((method) => {
                const values = microNames.map((name) => read(name, method))
                const best = Math.min(
                    ...values.filter((value): value is number => value !== undefined)
                )

                return [
                    method,
                    ...values.map((value) =>
                        value === best
                            ? `**${formatDuration(value)}**`
                            : formatDuration(value)
                    ),
                ]
            })
        )
    const parts = [`## Summary — \`${results.commit}\``]

    if (methods.length > 0) {
        parts.push(
            '- **Encoding** (server side: decode request + encode response, without Zod)\n\n' +
                summaryTable(encoding)
        )
    }

    if (methods.length > 0 && results.load.length > 0) {
        parts.push(
            `- **Transport** (server CPU per request at ${SUMMARY_USERS} users, minus the server pipeline)\n\n` +
                summaryTable(transport)
        )
    }

    return parts.join('\n\n')
}

export const renderReport = function (results: BenchResults): string {
    const names = results.variants.map(({ name }) => name)
    const [baseline, ...candidates] = names
    const ratioHeader = candidates.map((candidate) => `${candidate} / ${baseline}`)
    const microNames = [...names, ...results.codecs.map(({ name }) => name)]
    const microRatioHeader = microNames
        .slice(1)
        .map((candidate) => `${candidate} / ${baseline}`)
    const withRatio = (
        values: (number | null | undefined)[],
        text: (value: number | null | undefined) => string
    ) => [...values.map(text), ...values.slice(1).map((value) => ratio(values[0], value))]
    const sections: string[] = []

    sections.push(
        `# zod-to-proto benchmarks\n\n${results.date}, commit \`${results.commit}\`\n\n` +
            table(
                ['', ''],
                Object.entries(results.environment).map(([key, value]) => [
                    key,
                    String(value),
                ]),
                true
            ) +
            '\n\n' +
            table(
                ['variant', 'what runs', 'versions'],
                [...results.variants, ...results.codecs].map((variant) => [
                    variant.name,
                    variant.label,
                    Object.entries(variant.versions)
                        .map(([name, version]) => `${name}@${version}`)
                        .join(', '),
                ]),
                true
            )
    )

    sections.push(renderSummary(results, microNames))

    if (Object.keys(results.install).length > 0) {
        sections.push(
            '## Install footprint\n\n`node_modules` of each variant, build-time tools (ts-proto) included.\n\n' +
                table(
                    ['', ...names, ...ratioHeader],
                    [
                        [
                            'packages',
                            ...withRatio(
                                names.map((name) => results.install[name]?.packages),
                                (value) => format(value, 0)
                            ),
                        ],
                        [
                            'size',
                            ...withRatio(
                                names.map((name) => results.install[name]?.bytes),
                                formatBytes
                            ),
                        ],
                    ]
                )
        )
    }

    for (const [copies, byVariant] of Object.entries(results.build)) {
        const stepNames = [
            ...new Set(
                names.flatMap((name) => Object.keys(byVariant[name]?.steps ?? {}))
            ),
        ]
        const artifactRows: [
            string,
            (build: BuildResult) => number,
            (value: number | null | undefined) => string,
        ][] = [
            [
                'generated files',
                (build) => build.artifacts.generatedFiles,
                (value) => format(value, 0),
            ],
            [
                'generated lines (.proto + .ts)',
                (build) => build.artifacts.generatedLines,
                (value) => format(value, 0),
            ],
            ['generated size', (build) => build.artifacts.generatedBytes, formatBytes],
            ['server bundle', (build) => build.artifacts.bundleBytes, formatBytes],
            [
                'server bundle (gzip)',
                (build) => build.artifacts.bundleGzipBytes,
                formatBytes,
            ],
        ]

        sections.push(
            `## Build — ${copies} service(s)\n\nMedian wall time in ms, each step a fresh process.\n\n` +
                table(
                    ['step', ...names, ...ratioHeader],
                    [
                        ...stepNames.map((step) => [
                            step,
                            ...withRatio(
                                names.map((name) => byVariant[name]?.steps[step]?.median),
                                (value) => format(value)
                            ),
                        ]),
                        [
                            '**total**',
                            ...withRatio(
                                names.map((name) => byVariant[name]?.total.median),
                                (value) => `**${format(value)}**`
                            ),
                        ],
                    ]
                ) +
                '\n\n' +
                table(
                    ['artifact', ...names, ...ratioHeader],
                    artifactRows.map(([label, read, text]) => [
                        label,
                        ...withRatio(
                            names.map((name) =>
                                byVariant[name] ? read(byVariant[name]) : undefined
                            ),
                            text
                        ),
                    ])
                )
        )
    }

    for (const [copies, byVariant] of Object.entries(results.startup)) {
        const firstCallRows = Object.keys(byVariant[names[0]!] ?? {})
            .filter(
                (key) => key.startsWith('firstCall:') || key.startsWith('secondCall:')
            )
            .map((key) => [
                key
                    .replace('firstCall:', 'first call ')
                    .replace('secondCall:', 'second call '),
                key,
            ])

        sections.push(
            `## Startup — ${copies} service(s)\n\nMedian (p95) in ms over every run; first and second call are the first two requests to each method after listening.\n\n` +
                table(
                    ['', ...names, ...ratioHeader],
                    [
                        ...Object.entries(STARTUP_ROWS).map(([key, label]) => [
                            label,
                            key,
                        ]),
                        ...firstCallRows.map(([label, key]) => [`${label} (ms)`, key]),
                    ].map(([label, key]) => [
                        label!,
                        ...names.map((name) => {
                            const summary = byVariant[name]?.[key!]

                            return summary
                                ? `${format(summary.median, 2)} (${format(summary.p95, 2)})`
                                : '—'
                        }),
                        ...candidates.map((candidate) =>
                            ratio(
                                byVariant[baseline!]?.[key!]?.median,
                                byVariant[candidate]?.[key!]?.median
                            )
                        ),
                    ])
                )
        )
    }

    if (Object.keys(results.micro).length > 0) {
        const methods = Object.keys(results.micro[microNames[0]!]?.methods ?? {})

        sections.push(
            '## Codec micro-benchmarks\n\nTime per operation, in-process, median of 5 samples. `—` means the variant does not do it: 0.2.0 and the codec-only entries never validate with Zod. For `hono`, encode and decode are `JSON.stringify` and `JSON.parse`. `pbf` and `protobuf-es` produce the same bytes as v0.2.0.\n\n' +
                methods
                    .map((method) => {
                        const read = (name: string) =>
                            results.micro[name]?.methods[method]
                        const sizeRows = (
                            [
                                ['request size', 'requestBytes'],
                                ['response size', 'responseBytes'],
                            ] as const
                        ).map(([label, key]) => [
                            label,
                            ...withRatio(
                                microNames.map((name) => read(name)?.[key]),
                                formatBytes
                            ),
                        ])

                        return (
                            `### ${method}\n\n` +
                            table(
                                ['operation', ...microNames, ...microRatioHeader],
                                [
                                    ...sizeRows,
                                    ...Object.entries(MICRO_OPERATIONS).map(
                                        ([key, label]) => [
                                            label,
                                            ...withRatio(
                                                microNames.map(
                                                    (name) => read(name)?.nsPerOp[key]
                                                ),
                                                formatDuration
                                            ),
                                        ]
                                    ),
                                ]
                            )
                        )
                    })
                    .join('\n\n')
        )
    }

    if (results.load.length > 0) {
        const metrics: [string, (run: LoadRun['variants'][string]) => number, number][] =
            [
                ['requests/s', (run) => run.requestsPerSecond, 0],
                ['latency p50 (ms)', (run) => run.latencyMs.p50, 2],
                ['latency p90 (ms)', (run) => run.latencyMs.p90, 2],
                ['latency p99 (ms)', (run) => run.latencyMs.p99, 2],
                ['latency max (ms)', (run) => run.latencyMs.max, 2],
                ['server CPU %', (run) => run.serverCpuPercent, 0],
                [
                    'requests per server CPU-second',
                    (run) => run.requestsPerServerCpuSecond,
                    0,
                ],
                ['server peak RSS (MB)', (run) => run.serverPeakRssMb, 1],
                ['server peak heap used (MB)', (run) => run.serverPeakHeapUsedMb, 1],
                ['client CPU %', (run) => run.clientCpuPercent, 0],
                ['errors', (run) => run.errors, 0],
            ]

        sections.push(
            '## Load\n\n' +
                'Closed-loop virtual users on a separate process sending pre-encoded requests, through `@grpc/grpc-js` to the gRPC variants, so their client is identical, and through `node:http` keep-alive sockets to `hono`. ' +
                '`Mixed` is 60 % GetProduct, 25 % ListProducts, 15 % CreateOrder. ' +
                'Users with a think time wait a random 0.5–1.5× of it between requests. ' +
                'A client CPU close to its worker count × 100 % means the client, not the server, capped the throughput: compare requests per server CPU-second then.\n\n' +
                results.load
                    .map((run) => {
                        const title = `### ${run.scenario} — ${run.users} user(s)${run.thinkTimeMs > 0 ? `, ${run.thinkTimeMs} ms think time` : ''}`
                        const errorSamples = names
                            .map(
                                (name) =>
                                    run.variants[name]?.errorSample &&
                                    `- ${name}: \`${run.variants[name].errorSample}\``
                            )
                            .filter(Boolean)

                        return (
                            `${title}\n\n` +
                            table(
                                ['', ...names, ...ratioHeader],
                                metrics.map(([label, read, digits]) => [
                                    label,
                                    ...withRatio(
                                        names.map((name) =>
                                            run.variants[name]
                                                ? read(run.variants[name])
                                                : undefined
                                        ),
                                        (value) => format(value, digits)
                                    ),
                                ])
                            ) +
                            (errorSamples.length > 0
                                ? `\n\n${errorSamples.join('\n')}`
                                : '')
                        )
                    })
                    .join('\n\n')
        )
    }

    return `${sections.join('\n\n')}\n`
}
