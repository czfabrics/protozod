import path from 'node:path'

export type BuildStep = {
    name: string
    command: string
    args: string[]
}

export type Variant = {
    name: string
    label: string
    dir: string
    prepareSteps: BuildStep[]
    buildSteps: BuildStep[]
    generatedPaths: string[]
    serverEnv: Record<string, string>
}

export const BENCHMARKS_DIR = path.resolve(import.meta.dirname, '..')

const BIN_DIR = path.join(BENCHMARKS_DIR, 'node_modules', '.bin')

const PACKAGES_DIR = path.resolve(BENCHMARKS_DIR, '..', 'packages')

const getCommonSteps = function (dir: string): BuildStep[] {
    return [
        {
            name: 'typecheck',
            command: path.join(BIN_DIR, 'tsc'),
            args: ['--project', 'tsconfig.json'],
        },
        {
            name: 'bundle',
            command: process.execPath,
            args: [
                path.join(BENCHMARKS_DIR, 'lib', 'bundle.ts'),
                dir,
                'src/server.ts',
                '.out/server.cjs',
            ],
        },
    ]
}

const makeVariant = function (
    name: string,
    label: string,
    getSteps: (
        dir: string
    ) => Omit<Variant, 'name' | 'label' | 'dir' | 'prepareSteps'> &
        Partial<Pick<Variant, 'prepareSteps'>>
): Variant {
    const dir = path.join(BENCHMARKS_DIR, name)

    return { name, label, dir, prepareSteps: [], ...getSteps(dir) }
}

export const VARIANTS: Variant[] = [
    makeVariant('v0.2.0', 'zod-to-proto 0.2.0 + ts-proto', (dir) => ({
        buildSteps: [
            {
                name: 'generate .proto',
                command: path.join(BIN_DIR, 'tsx'),
                args: ['--tsconfig', 'tsconfig.json', 'prepare-proto.ts'],
            },
            { name: 'protoset', command: 'bash', args: ['codegen.sh', 'protoset'] },
            { name: 'ts-proto codegen', command: 'bash', args: ['codegen.sh', 'ts'] },
            ...getCommonSteps(dir),
        ],
        generatedPaths: ['proto/services', 'proto/.gen', 'src/.gen'],
        serverEnv: {
            BENCH_PROTOSET_PATH: path.join(dir, 'proto', '.gen', 'protoset.bin'),
        },
    })),
    makeVariant('v0.3.0', 'zod-grpc 0.3.0-beta.1 (protobufjs runtime)', (dir) => ({
        buildSteps: getCommonSteps(dir),
        generatedPaths: [],
        serverEnv: {},
    })),
    makeVariant('local', 'zod-grpc from this checkout', (dir) => ({
        prepareSteps: ['zod-to-proto', 'zod-grpc'].map((name) => ({
            name: `build ${name}`,
            command: 'bun',
            args: ['run', '--cwd', path.join(PACKAGES_DIR, name), 'build'],
        })),
        buildSteps: getCommonSteps(dir),
        generatedPaths: [],
        serverEnv: {},
    })),
    makeVariant('hono', 'Hono + Zod, JSON over HTTP/1.1, no gRPC', (dir) => ({
        buildSteps: getCommonSteps(dir),
        generatedPaths: [],
        serverEnv: {},
    })),
]

export type CodecOnly = {
    name: string
    label: string
    dir: string
    entry: string
    generate: BuildStep
}

const CODECS_DIR = path.join(BENCHMARKS_DIR, 'codecs')

const makeCodec = function (name: string, label: string, entry: string): CodecOnly {
    return {
        name,
        label,
        dir: CODECS_DIR,
        entry,
        generate: { name: 'codegen', command: 'bash', args: ['codegen.sh', name] },
    }
}

export const CODECS: CodecOnly[] = [
    makeCodec('pbf', 'pbf codec only, no server', 'src/pbf.ts'),
    makeCodec('protobuf-es', 'protobuf-es codec only, no server', 'src/protobuf_es.ts'),
]
