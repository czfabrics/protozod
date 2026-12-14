import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, realpathSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'

const PROTOVALIDATE_URL =
    'https://raw.githubusercontent.com/bufbuild/protovalidate/v1.3.0/proto/protovalidate'
const GOOGLEAPIS_URL =
    'https://raw.githubusercontent.com/googleapis/googleapis/b958589b4265234f5052c120077ca729f9e372e7'
const PROTOC_INCLUDE = 'protoc'

const PROTO_DIRECTORY = join(__dirname, 'proto')
const OUTPUT_PATH = join(__dirname, 'external.binpb')

const EXTERNAL_PROTOS: readonly { importPath: string; source: string }[] = [
    { importPath: 'google/protobuf/empty.proto', source: PROTOC_INCLUDE },
    { importPath: 'google/protobuf/descriptor.proto', source: PROTOC_INCLUDE },
    { importPath: 'google/protobuf/duration.proto', source: PROTOC_INCLUDE },
    { importPath: 'google/protobuf/field_mask.proto', source: PROTOC_INCLUDE },
    { importPath: 'google/protobuf/timestamp.proto', source: PROTOC_INCLUDE },
    {
        importPath: 'google/api/annotations.proto',
        source: `${GOOGLEAPIS_URL}/google/api/annotations.proto`,
    },
    { importPath: 'google/api/http.proto', source: `${GOOGLEAPIS_URL}/google/api/http.proto` },
    {
        importPath: 'buf/validate/validate.proto',
        source: `${PROTOVALIDATE_URL}/buf/validate/validate.proto`,
    },
]

const getProtocIncludeDirectory = function (): string {
    const protocPath = execFileSync('which', ['protoc'], { encoding: 'utf8' }).trim()

    return join(dirname(realpathSync(protocPath)), '../include')
}

const main = function () {
    const protocInclude = getProtocIncludeDirectory()

    rmSync(PROTO_DIRECTORY, { recursive: true, force: true })

    for (const { importPath, source } of EXTERNAL_PROTOS) {
        const destination = join(PROTO_DIRECTORY, importPath)

        mkdirSync(dirname(destination), { recursive: true })

        if (source === PROTOC_INCLUDE) {
            copyFileSync(join(protocInclude, importPath), destination)
            continue
        }

        execFileSync('curl', [
            '--silent',
            '--show-error',
            '--fail',
            '--location',
            '--output',
            destination,
            source,
        ])
    }

    execFileSync('protoc', [
        `--proto_path=${PROTO_DIRECTORY}`,
        '--include_imports',
        `--descriptor_set_out=${OUTPUT_PATH}`,
        ...EXTERNAL_PROTOS.map((item) => item.importPath),
    ])

    console.log(`Wrote ${EXTERNAL_PROTOS.length} protos to ${OUTPUT_PATH}`)
}

main()
