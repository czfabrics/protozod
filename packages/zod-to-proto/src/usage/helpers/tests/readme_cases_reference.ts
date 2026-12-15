import { getExternalDescriptorRoot } from '#proto3_protoset/helpers/get_external_descriptor_root'
import { zodToProto } from '#usage/helpers/zod_to_proto'
import type { ReadmeCase } from '#usage/helpers/tests/readme_cases'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const REPOSITORY_DIRECTORY = resolve(import.meta.dirname, '../../../../../..')
const EXTERNAL_PROTO_DIRECTORY = join(REPOSITORY_DIRECTORY, 'external_proto/proto')
const TS_PROTO_PLUGIN = join(
    REPOSITORY_DIRECTORY,
    'node_modules/.bin/protoc-gen-ts_proto'
)

const TS_PROTO_OPTIONS = [
    'oneof=unions-value',
    'stringEnums=true',
    'forceLong=bigint',
    'outputServices=nice-grpc',
    'outputServices=generic-definitions',
    'useExactTypes=false',
    'esModuleInterop=true',
]

export type TsProtoMessageFns = {
    encode(message: unknown): { finish(): Uint8Array }
    decode(input: Uint8Array): unknown
    fromPartial(object: unknown): unknown
}

export type TsProtoServiceDefinition = {
    methods: Record<
        string,
        { requestType: TsProtoMessageFns; responseType: TsProtoMessageFns }
    >
}

export type TsProtoModule = Record<string, unknown>

export type DescriptorFile = Record<string, unknown> & { name: string }

export type ReferenceOutput = {
    fileName: string
    protocDescriptorSet: Uint8Array
    tsProtoDirectory: string
}

export const decodeDescriptorSet = function (bytes: Uint8Array): DescriptorFile[] {
    const { root } = getExternalDescriptorRoot()
    const FileDescriptorSet = root.lookupType('google.protobuf.FileDescriptorSet')
    const set = FileDescriptorSet.toObject(FileDescriptorSet.decode(bytes), {
        longs: String,
        enums: String,
        bytes: String,
    })

    return (set as { file: DescriptorFile[] }).file
}

export const compileWithProtoc = function (proto: string): void {
    const packageName = /^package (.+);$/m.exec(proto)![1]!
    const fileName = `${packageName.replaceAll('.', '/')}.proto`
    const caseDirectory = join(
        REPOSITORY_DIRECTORY,
        '.cache/protoc',
        createHash('sha256').update(proto).digest('hex').slice(0, 16)
    )
    const protoDirectory = join(caseDirectory, 'proto')

    rmSync(caseDirectory, { recursive: true, force: true })
    mkdirSync(dirname(join(protoDirectory, fileName)), { recursive: true })
    writeFileSync(join(protoDirectory, fileName), proto)

    execFileSync(
        'protoc',
        [
            `--proto_path=${protoDirectory}`,
            `--proto_path=${EXTERNAL_PROTO_DIRECTORY}`,
            `--descriptor_set_out=${join(caseDirectory, 'protoc.binpb')}`,
            fileName,
        ],
        { stdio: 'pipe' }
    )
}

export const getReferenceOutput = function (
    scope: string,
    readmeCase: ReadmeCase,
    fileName: string
): ReferenceOutput {
    const caseDirectory = join(
        REPOSITORY_DIRECTORY,
        '.cache/readme_cases',
        scope,
        readmeCase.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '_')
    )
    const protoDirectory = join(caseDirectory, 'proto')
    const tsProtoDirectory = join(caseDirectory, 'ts_proto')
    const descriptorSetPath = join(caseDirectory, 'protoc.binpb')

    rmSync(caseDirectory, { recursive: true, force: true })
    mkdirSync(dirname(join(protoDirectory, fileName)), { recursive: true })
    mkdirSync(tsProtoDirectory, { recursive: true })
    writeFileSync(join(protoDirectory, fileName), zodToProto(readmeCase.raw))

    const protoPaths = [
        `--proto_path=${protoDirectory}`,
        `--proto_path=${EXTERNAL_PROTO_DIRECTORY}`,
    ]

    execFileSync('protoc', [
        ...protoPaths,
        '--include_imports',
        `--descriptor_set_out=${descriptorSetPath}`,
        fileName,
    ])

    execFileSync('protoc', [
        ...protoPaths,
        `--plugin=protoc-gen-ts_proto=${TS_PROTO_PLUGIN}`,
        `--ts_proto_out=${tsProtoDirectory}`,
        `--ts_proto_opt=${TS_PROTO_OPTIONS.join(',')}`,
        fileName,
    ])

    return {
        fileName,
        protocDescriptorSet: readFileSync(descriptorSetPath),
        tsProtoDirectory,
    }
}

export const importTsProtoModule = async function (
    reference: ReferenceOutput
): Promise<TsProtoModule> {
    return import(
        join(reference.tsProtoDirectory, reference.fileName.replace(/\.proto$/, '.ts'))
    )
}
