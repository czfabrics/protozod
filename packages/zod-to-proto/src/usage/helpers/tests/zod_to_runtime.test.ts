import { MessageIn } from '#usage/types/messages'
import { zodToProto } from '#usage/helpers/zod_to_proto'
import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import { pz } from '#zod/helpers/zod_one_of_union'
import type { Proto3RawFile } from '#usage/types/file'
import { Status } from 'nice-grpc'
import type { CallContext, ServerMiddlewareCall } from 'nice-grpc'
import { ServerReflectionService } from 'nice-grpc-server-reflection'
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

const runValidation = async function (path: string, request: unknown) {
    const { validation } = zodToRuntime(getRawFile())
    const received: unknown[] = []

    const call = {
        method: { path, requestStream: false, responseStream: false, options: {} },
        requestStream: false,
        responseStream: false,
        request,
        // oxlint-disable-next-line require-yield
        next: async function* (nextRequest: unknown) {
            received.push(nextRequest)
            return {}
        },
    } as unknown as ServerMiddlewareCall<unknown, unknown>

    const result = await validation(call, {} as CallContext).next()

    return { result, received }
}

const getValidRequest = function () {
    return {
        fullName: 'Ada',
        retryCount: 3,
        role: 'VIEWER',
        tags: [],
        task: { $case: 'synchronizeUsers', value: { externalId: 'w-1' } },
    }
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

    test('Testing that the validation middleware passes a valid request through', async ({
        expect,
    }) => {
        const { result, received } = await runValidation(
            `/${SERVICE_FULL_NAME}/PostAsyncTasks`,
            getValidRequest()
        )

        expect(result).toStrictEqual({ done: true, value: {} })
        expect(received).toStrictEqual([getValidRequest()])
    })

    test('Testing that the validation middleware rejects an invalid request with INVALID_ARGUMENT', async ({
        expect,
    }) => {
        await expect(
            runValidation(`/${SERVICE_FULL_NAME}/PostAsyncTasks`, {
                ...getValidRequest(),
                fullName: 42,
            })
        ).rejects.toMatchObject({ code: Status.INVALID_ARGUMENT })
    })

    test('Testing that the validation middleware passes an unknown path through', async ({
        expect,
    }) => {
        const request = { anything: 42 }

        const { received } = await runValidation('/unknown.v1.Service/Method', request)

        expect(received).toStrictEqual([request])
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

    test('Testing that reflection serves the protoset of the declared services', async ({
        expect,
    }) => {
        const { protoset, reflection } = zodToRuntime(getRawFile())

        expect(reflection.definition).toBe(ServerReflectionService)
        expect(reflection.definition.serverReflectionInfo.path).toBe(
            '/grpc.reflection.v1.ServerReflection/ServerReflectionInfo'
        )
        expect(reflection.implementation.serverReflectionInfo).toBeTypeOf('function')
        expect(protoset.length).toBeGreaterThan(0)
    })

    test('Testing that a name collision is reported before protobufjs sees it', async ({
        expect,
    }) => {
        const Input = z.object({
            role: z.enum(['ADMIN', 'VIEWER']),
            roles: z.array(z.enum(['ADMIN', 'VIEWER'])),
        })

        expect(() =>
            zodToRuntime({
                packageName: 'services.user.v1',
                services: [
                    {
                        name: 'UserService',
                        functions: [{ name: 'GetUsers', in: MessageIn.new(Input) }],
                    },
                ],
            })
        ).toThrowError(/"GetUsersInputRole".*protoDefinitionName/)
    })
})
