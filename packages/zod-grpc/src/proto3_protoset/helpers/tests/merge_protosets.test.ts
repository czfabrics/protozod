import { mergeProtosets } from '#proto3_protoset/helpers/merge_protosets'
import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import { MessageIn, Proto3HttpAnnotation } from '@czfabrics/zod-to-proto'
import descriptor from 'protobufjs/ext/descriptor/index.js'
import { describe, test } from 'vitest'
import z from 'zod'

const getProtoset = function (packageName: string): Uint8Array {
    return zodToRuntime({
        syntax: 'proto3',
        packageName,
        services: [
            {
                name: 'UserService',
                functions: [
                    {
                        name: 'GetUser',
                        in: MessageIn.new(z.object({ id: z.string() })),
                        extensions: [
                            Proto3HttpAnnotation.useExtension({ get: `/${packageName}` }),
                        ],
                    },
                ],
            },
        ],
    }).protoset
}

const getFileNames = function (protoset: Uint8Array): string[] {
    const set = descriptor.FileDescriptorSet.decode(protoset) as unknown as {
        file: { name: string }[]
    }

    return set.file.map(({ name }) => name)
}

describe('`mergeProtosets` test suite', () => {
    test('Testing that a file shared by several protosets is kept once', async ({
        expect,
    }) => {
        const first = getProtoset('services.first.v1')
        const second = getProtoset('services.second.v1')

        const names = getFileNames(mergeProtosets([first, second]))

        expect(names).toStrictEqual([
            ...new Set([...getFileNames(first), ...getFileNames(second)]),
        ])
        expect(names).toContain('services/first/v1.proto')
        expect(names).toContain('services/second/v1.proto')
        expect(names).toContain('google/api/annotations.proto')
    })

    test('Testing that the files are copied byte for byte', async ({ expect }) => {
        const protoset = getProtoset('services.first.v1')

        expect(Buffer.from(mergeProtosets([protoset]))).toStrictEqual(
            Buffer.from(protoset)
        )
    })
})
