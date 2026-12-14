import { RpcServer } from '#usage/classes/rpc_server'
import { RpcService } from '#usage/classes/rpc_service'
import { zodToProto } from '#usage/helpers/zod_to_proto'
import { RpcClient } from '#usage/types/rpc_client'
import { RpcContract } from '#usage/types/rpc_contract'
import type { RpcMiddleware } from '#usage/types/rpc_middleware'
import { createChannel, createServer, Metadata, ServerError, Status } from 'nice-grpc'
import type { Channel } from 'nice-grpc'
import { afterAll, beforeAll, describe, test } from 'vitest'
import { z } from 'zod'

const authMiddleware: RpcMiddleware<{}, { user: string }> = async function* (
    call,
    context
) {
    const authorization = context.metadata.get('Authorization')

    if (authorization === undefined) {
        throw new ServerError(Status.UNAUTHENTICATED, 'Missing Authorization header')
    }

    return yield* call.next(call.request, { ...context, user: authorization })
}

const CounterContract = RpcContract.new({
    name: 'CounterService',
    packageName: 'services.counter.v1',
    functions: {
        Add: {
            input: z.object({ left: z.string().transform(Number), right: z.int() }),
            output: z.object({
                sum: z.int(),
                user: z.string(),
                label: z.string().default('sum'),
            }),
            http: { method: 'post' },
        },
        CountUp: {
            input: z.object({ to: z.int().min(1) }),
            output: z.object({ value: z.int() }),
            outStream: true,
        },
        Total: {
            input: z.object({ value: z.int() }),
            inStream: true,
            output: z.object({ total: z.int() }),
        },
        Reset: {},
    },
})

const CounterRpcService = RpcService.implement(
    CounterContract,
    { with: [authMiddleware] },
    {
        async Add(input, context) {
            return { sum: input.left + input.right, user: context.user }
        },
        async *CountUp(input) {
            for (let value = 1; value <= input.to; value++) {
                yield { value }
            }
        },
        async Total(inputs) {
            let total = 0

            for await (const input of inputs) {
                total += input.value
            }

            return { total }
        },
        Reset() {
            return {}
        },
    }
)

describe('RpcClient', () => {
    const rpcServer = new RpcServer(createServer())
    let channel: Channel

    const getClient = function (authorization?: string) {
        return RpcClient.new(CounterContract, channel, {
            callOptions: {
                metadata:
                    authorization === undefined
                        ? undefined
                        : Metadata({ Authorization: authorization }),
            },
        })
    }

    beforeAll(async () => {
        rpcServer.addService(new CounterRpcService())
        rpcServer.loadServices()

        const port = await rpcServer.server.listen('127.0.0.1:0')

        channel = createChannel(`127.0.0.1:${port}`)
    })

    afterAll(async () => {
        channel.close()
        await rpcServer.server.shutdown()
    })

    test('Testing that a unary call sends the input before parsing and gets the parsed output', async ({
        expect,
    }) => {
        await expect(
            getClient('alice').Add({ left: '40', right: 2 })
        ).resolves.toStrictEqual({
            sum: 42,
            user: 'alice',
            label: 'sum',
        })
    })

    test('Testing that a call without input needs no request', async ({ expect }) => {
        await expect(getClient('alice').Reset()).resolves.toEqual({})
    })

    test('Testing that a streamed response is received', async ({ expect }) => {
        await expect(
            Array.fromAsync(getClient('alice').CountUp({ to: 3 }))
        ).resolves.toStrictEqual([{ value: 1 }, { value: 2 }, { value: 3 }])
    })

    test('Testing that a streamed request is sent', async ({ expect }) => {
        const values = async function* () {
            yield { value: 1 }
            yield { value: 2 }
            yield { value: 3 }
        }

        await expect(getClient('alice').Total(values())).resolves.toStrictEqual({
            total: 6,
        })
    })

    test('Testing that the call options of one call override the client ones', async ({
        expect,
    }) => {
        await expect(
            getClient().Add(
                { left: '1', right: 1 },
                { metadata: Metadata({ Authorization: 'bob' }) }
            )
        ).resolves.toMatchObject({ user: 'bob' })
    })

    test('Testing that a server error is thrown with its status', async ({ expect }) => {
        await expect(getClient().Reset()).rejects.toMatchObject({
            code: Status.UNAUTHENTICATED,
        })
        await expect(
            Array.fromAsync(getClient('alice').CountUp({ to: 0 }))
        ).rejects.toMatchObject({ code: Status.INVALID_ARGUMENT })
    })

    test('Testing that the server and the client derive the same proto file from the contract', ({
        expect,
    }) => {
        const [serverFile] = rpcServer.intoRawFiles()
        const clientFile = {
            packageName: CounterContract.packageName,
            services: [RpcContract.intoRawService(CounterContract)],
        }

        expect(zodToProto(serverFile!)).toBe(zodToProto(clientFile))
    })
})
