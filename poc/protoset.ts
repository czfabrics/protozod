import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getFullUsageSettings } from '#usage/helpers/get_full_usage_settings'
import { MessageIn } from '#usage/types/messages'
import { Proto3RawFile } from '#usage/types/file'
import { pz } from '#zod/helpers/zod_one_of_union'
import * as descriptor from 'protobufjs/ext/descriptor'
import z from 'zod'
import { getDescriptorRoot } from './protoset/get_descriptor_root'
import { getFileDescriptor } from './protoset/get_file_descriptor'

type DescriptorSet = {
    file: {
        name: string
        package?: string
        dependency?: string[]
        messageType?: { name: string }[]
    }[]
}

const TargetSchema = z.object({
    externalId: z.string().nonempty(),
})

const PostAsyncTasksInputSchema = z.object({
    fullName: z.string(),
    retryCount: z.int(),
    role: z.enum(['ADMIN', 'VIEWER']),
    tags: z.array(z.string()),
    scores: z.record(z.string(), z.int()),
    task: pz.oneOfUnion([
        ['synchronizeUsers', TargetSchema],
        ['createWorkspace', TargetSchema],
    ]),
})

const getRawFile = function (): Proto3RawFile {
    return {
        syntax: 'proto3',
        packageName: 'services.synchronization.v1',
        services: [
            {
                name: 'SynchronizationService',
                functions: [
                    {
                        name: 'PostAsyncTasks',
                        in: MessageIn.new(PostAsyncTasksInputSchema),
                    },
                ],
            },
        ],
    }
}

const getProtosetBytes = function (raw: Proto3RawFile): Uint8Array {
    const file = Proto3RawFile.into(raw, getFullUsageSettings()).propagateTypePrefix()
    const { root, files } = getDescriptorRoot()

    const FileDescriptorSet = root.lookupType('google.protobuf.FileDescriptorSet')
    const set = FileDescriptorSet.fromObject({
        file: [...files, getFileDescriptor(file, root)],
    })

    return FileDescriptorSet.encode(set).finish()
}

const outputPath = process.argv[2] ?? join(tmpdir(), 'service.protoset.bin')
const bytes = getProtosetBytes(getRawFile())

writeFileSync(outputPath, bytes)

const set = descriptor.FileDescriptorSet.decode(bytes).toJSON() as DescriptorSet

console.log(`${outputPath} (${bytes.length} bytes)`)

for (const file of set.file) {
    const messages = (file.messageType ?? []).map((message) => message.name)
    const dependency = file.dependency ?? []

    console.log(
        `${file.name} package=${file.package} dependency=[${dependency.join(', ')}] messages=[${messages.join(', ')}]`
    )
}
