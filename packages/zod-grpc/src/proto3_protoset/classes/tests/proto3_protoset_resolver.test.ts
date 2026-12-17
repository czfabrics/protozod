import { Proto3ProtosetExternalDescriptorRoot } from '#proto3_protoset/classes/proto3_protoset_external_descriptor_root'
import { Proto3ProtosetResolver } from '#proto3_protoset/classes/proto3_protoset_resolver'
import {
    getFullUsageSettings,
    MessageIn,
    Proto3RawFile,
    pz,
} from '@czfabrics/zod-to-proto'
import descriptor from 'protobufjs/ext/descriptor/index.js'
import { describe, test, vi } from 'vitest'
import z from 'zod'

type DescriptorSet = {
    file: {
        name: string
        package?: string
        dependency?: string[]
        message_type?: {
            name: string
            field?: {
                name: string
                json_name?: string
                type_name?: string
                options?: Record<string, unknown>
            }[]
            nested_type?: {
                name: string
                field?: { name: string; json_name?: string }[]
                options?: { map_entry?: boolean }
            }[]
            enum_type?: { name: string; value?: { name: string; number?: number }[] }[]
            oneof_decl?: { name: string; options?: Record<string, unknown> }[]
        }[]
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
    owner: TargetSchema,
    task: pz.oneOfUnion([
        ['synchronizeUsers', TargetSchema],
        ['createWorkspace', TargetSchema],
    ]),
})

const getRawFile = function (
    input: z.ZodObject = PostAsyncTasksInputSchema
): Proto3RawFile {
    return {
        syntax: 'proto3',
        packageName: 'services.synchronization.v1',
        services: [
            {
                name: 'SynchronizationService',
                functions: [
                    {
                        name: 'PostAsyncTasks',
                        in: MessageIn.new(input),
                    },
                ],
            },
        ],
    }
}

const getDescriptorSet = function (
    input: z.ZodObject = PostAsyncTasksInputSchema
): DescriptorSet {
    const resolver = new Proto3ProtosetResolver()
    const bytes = resolver.resolveType(
        Proto3RawFile.into(getRawFile(input), getFullUsageSettings())
    )

    const { root } = new Proto3ProtosetExternalDescriptorRoot().get()
    const FileDescriptorSet = root.lookupType('google.protobuf.FileDescriptorSet')

    return FileDescriptorSet.toObject(FileDescriptorSet.decode(bytes)) as DescriptorSet
}

const getInputMessage = function (set: DescriptorSet) {
    return set.file
        .at(-1)
        ?.message_type?.find((message) => message.name === 'PostAsyncTasksInput')
}

describe('`Proto3ProtosetResolver` test suite', () => {
    test('Testing that the generated file comes last, after only the files it imports', async ({
        expect,
    }) => {
        const set = getDescriptorSet()
        const generated = set.file.at(-1)
        const externalNames = set.file.slice(0, -1).map((file) => file.name)

        expect(generated?.name).toBe('services/synchronization/v1.proto')
        expect(generated?.package).toBe('services.synchronization.v1')
        expect(generated?.dependency).toStrictEqual([
            'buf/validate/validate.proto',
            'google/protobuf/empty.proto',
        ])

        expect(externalNames).toStrictEqual([
            'google/protobuf/empty.proto',
            'google/protobuf/descriptor.proto',
            'google/protobuf/duration.proto',
            'google/protobuf/field_mask.proto',
            'google/protobuf/timestamp.proto',
            'buf/validate/validate.proto',
        ])
    })

    test('Testing that map fields get a <Field>Entry nested type', async ({ expect }) => {
        const input = getInputMessage(getDescriptorSet())

        expect(input?.nested_type).toStrictEqual([
            expect.objectContaining({
                name: 'ScoresEntry',
                options: { map_entry: true },
            }),
        ])
    })

    test('Testing that every field carries the json_name protoc derives', async ({
        expect,
    }) => {
        const input = getInputMessage(getDescriptorSet())

        expect(input?.field?.map((field) => field.json_name)).toStrictEqual([
            'fullName',
            'retryCount',
            'role',
            'tags',
            'scores',
            'owner',
            'synchronizeUsers',
            'createWorkspace',
        ])
        expect(
            input?.nested_type?.[0]?.field?.map((field) => field.json_name)
        ).toStrictEqual(['key', 'value'])
    })

    test('Testing that the protovalidate options survive the vendored descriptor', async ({
        expect,
    }) => {
        const input = getInputMessage(getDescriptorSet())
        const owner = input?.field?.find((field) => field.name === 'owner')

        expect(owner?.options?.['.buf.validate.field']).toStrictEqual({
            required: true,
        })
        expect(input?.oneof_decl?.[0]?.options?.['.buf.validate.oneof']).toStrictEqual({
            required: true,
        })
    })

    test('Testing that the protovalidate rules of a field survive the vendored descriptor', async ({
        expect,
    }) => {
        const input = getInputMessage(
            getDescriptorSet(
                PostAsyncTasksInputSchema.extend({ code: z.string().startsWith('A') })
            )
        )
        const code = input?.field?.find((field) => field.name === 'code')

        expect(code?.options?.['.buf.validate.field']).toStrictEqual({
            string: { prefix: 'A' },
        })
    })

    test('Testing that scalar and enum fields without presence carry no required', async ({
        expect,
    }) => {
        const input = getInputMessage(getDescriptorSet())
        const scalars = input?.field?.filter((field) =>
            ['full_name', 'retry_count', 'role'].includes(field.name)
        )

        expect(
            scalars?.map(
                (field) =>
                    (
                        field.options?.['.buf.validate.field'] as
                            | { required?: boolean }
                            | undefined
                    )?.required
            )
        ).toStrictEqual([undefined, undefined, undefined])
    })

    test('Testing that the sub-fields of a oneof carry no required', async ({
        expect,
    }) => {
        const input = getInputMessage(getDescriptorSet())
        const subFields = input?.field?.filter((field) =>
            ['synchronize_users', 'create_workspace'].includes(field.name)
        )

        expect(subFields?.map((field) => field.options)).toStrictEqual([
            undefined,
            undefined,
        ])
    })

    test('Testing that an enum is nested in a wrapper message of its name', async ({
        expect,
    }) => {
        const set = getDescriptorSet()
        const wrapper = set.file
            .at(-1)
            ?.message_type?.find((message) => message.name === 'PostAsyncTasksInputRole')
        const role = getInputMessage(set)?.field?.find((field) => field.name === 'role')

        expect(wrapper?.field).toBeUndefined()
        expect(wrapper?.enum_type).toStrictEqual([
            {
                name: 'Value',
                value: [
                    { name: 'ADMIN', number: 0 },
                    { name: 'VIEWER', number: 1 },
                ],
            },
        ])
        expect(role?.type_name).toBe(
            '.services.synchronization.v1.PostAsyncTasksInputRole.Value'
        )
    })

    test('Testing that a resolver decodes the external descriptor set once', async ({
        expect,
        onTestFinished,
    }) => {
        const decode = vi.spyOn(descriptor.FileDescriptorSet, 'decode')
        onTestFinished(() => decode.mockRestore())

        const resolver = new Proto3ProtosetResolver()
        const file = Proto3RawFile.into(getRawFile(), getFullUsageSettings())

        resolver.resolveType(file)
        resolver.resolveType(file)

        expect(decode).toHaveBeenCalledOnce()
    })
})
