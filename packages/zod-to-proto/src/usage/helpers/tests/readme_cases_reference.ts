import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const REPOSITORY_DIRECTORY = resolve(import.meta.dirname, '../../../../../..')
const EXTERNAL_PROTO_DIRECTORY = join(REPOSITORY_DIRECTORY, 'external_proto/proto')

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
