import { MessageIn } from '#usage/types/messages'
import { zodToProto } from '#usage/helpers/zod_to_proto'
import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import { pz } from '#zod/helpers/zod_one_of_union'
import type { Proto3RawFile } from '#usage/types/file'
import { describe, test } from 'vitest'
import z from 'zod'

const SERVICE_FULL_NAME = 'services.synchronization.v1.SynchronizationService'

const TargetSchema = z.object({
    externalId: z.string().nonempty(),
})

const TaskSchema = pz.oneOfUnion([
    ['synchronizeUsers', TargetSchema],
    ['createWorkspace', TargetSchema],
])

const PostAsyncTasksInputSchema = z.object({
    fullName: z.string(),
    retryCount: z.int(),
    role: z.enum(['ADMIN', 'VIEWER']),
    tags: z.array(z.string()),
    task: TaskSchema,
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

const getMethod = function () {
    const result = zodToRuntime(getRawFile())

    return result.services[SERVICE_FULL_NAME]?.['PostAsyncTasks']
}

const BigIntSchema = z.object({
    id: z.int64(),
})

const getBigIntMethod = function () {
    const result = zodToRuntime({
        syntax: 'proto3',
        packageName: 'services.synchronization.v1',
        services: [
            {
                name: 'SynchronizationService',
                functions: [
                    {
                        name: 'GetTask',
                        in: MessageIn.new(BigIntSchema),
                    },
                ],
            },
        ],
    })

    return result.services[SERVICE_FULL_NAME]?.['GetTask']
}

describe('`zodToRuntime` test suite', () => {
    test('Testing a round trip that the source Zod schema still accepts', async ({
        expect,
    }) => {
        const method = getMethod()

        const value = {
            fullName: 'Ada',
            retryCount: 3,
            role: 'VIEWER',
            tags: ['a', 'b'],
            task: { $case: 'synchronizeUsers', value: { externalId: 'w-1' } },
        }

        const bytes = method?.requestSerialize(value)
        const decoded = method?.requestDeserialize(bytes as Buffer)

        expect(decoded).toStrictEqual(value)
        expect(PostAsyncTasksInputSchema.safeParse(decoded).success).toBe(true)
    })

    test('Testing that the proto text is snake cased while the runtime is camel cased', async ({
        expect,
    }) => {
        const proto = zodToProto(getRawFile())
        const method = getMethod()

        const decoded = method?.requestDeserialize(
            method.requestSerialize({
                fullName: 'Ada',
                retryCount: 0,
                role: 'ADMIN',
                tags: [],
                task: { $case: 'createWorkspace', value: { externalId: 'w-2' } },
            })
        ) as Record<string, unknown>

        expect(proto).toContain('full_name')
        expect(Object.keys(decoded)).toContain('fullName')
    })

    test('Testing that a `z.int()` field round trips as a number', async ({ expect }) => {
        const method = getMethod()

        const decoded = method?.requestDeserialize(
            method.requestSerialize({
                fullName: 'Ada',
                retryCount: 7,
                role: 'ADMIN',
                tags: [],
                task: { $case: 'synchronizeUsers', value: { externalId: 'w-3' } },
            })
        ) as { retryCount: unknown }

        expect(typeof decoded.retryCount).toBe('number')
    })

    test('Testing that a z.int64() field round trips as a bigint the schema accepts', async ({
        expect,
    }) => {
        const method = getBigIntMethod()

        const value = { id: 2n ** 60n + 7n }

        const decoded = method?.requestDeserialize(method.requestSerialize(value))

        expect(decoded).toStrictEqual(value)
        expect(BigIntSchema.safeParse(decoded).success).toBe(true)
    })
})
