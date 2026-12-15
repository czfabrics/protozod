import { EffectRpcService } from '#effect/classes/effect_rpc_service'
import { EffectRpcStatusError } from '#effect/classes/effect_rpc_status_error'
import { EffectRpcClient } from '#effect/types/effect_rpc_client'
import { EffectRpcServer } from '#effect/types/effect_rpc_server'
import { RpcServer } from '#usage/classes/rpc_server'
import { RpcContract } from '#usage/types/rpc_contract'
import type { RpcMiddleware } from '#usage/types/rpc_middleware'
import { Context, Effect, Exit, Layer, Option, Stream } from 'effect'
import { createChannel, createServer, Metadata, ServerError, Status } from 'nice-grpc'
import type { Channel } from 'nice-grpc'
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, test } from 'vitest'
import { z } from 'zod'

class Counter extends Context.Service<Counter, { offset: number }>()('Counter') {}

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
    packageName: 'services.effect_counter.v1',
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
        Find: {
            input: z.object({ id: z.string() }),
            output: z.object({ id: z.string() }),
        },
    },
})

const CounterService = EffectRpcService.withContext<{}, Counter>().implement(
    CounterContract,
    { with: [authMiddleware] },
    {
        Add: (input, context) =>
            Effect.gen(function* () {
                const counter = yield* Counter

                return {
                    sum: input.left + input.right + counter.offset,
                    user: context.user,
                }
            }),
        CountUp: (input) =>
            Stream.range(1, input.to).pipe(Stream.map((value) => ({ value }))),
        Total: (inputs) =>
            inputs.pipe(
                Stream.runFold(
                    () => 0,
                    (total, input) => total + input.value
                ),
                Effect.map((total) => ({ total }))
            ),
        Reset: () => Effect.succeed({}),
        Find: (input) =>
            Effect.fail(
                new EffectRpcStatusError({
                    status: Status.NOT_FOUND,
                    details: `No counter ${input.id}`,
                })
            ),
    }
)

describe('EffectRpcService', () => {
    const rpcServer = new RpcServer(createServer())
    let channel: Channel

    const getClient = function (authorization?: string) {
        return EffectRpcClient.new(CounterContract, channel, {
            callOptions: {
                metadata:
                    authorization === undefined
                        ? undefined
                        : Metadata({ Authorization: authorization }),
            },
        })
    }

    beforeAll(async () => {
        rpcServer.addService(new CounterService(Context.make(Counter, { offset: 10 })))
        rpcServer.loadServices()

        const port = await rpcServer.server.listen('127.0.0.1:0')

        channel = createChannel(`127.0.0.1:${port}`)
    })

    afterAll(async () => {
        channel.close()
        await rpcServer.server.shutdown()
    })

    test('Testing that a unary handler runs with the services of its runtime context', async ({
        expect,
    }) => {
        await expect(
            Effect.runPromise(getClient('alice').Add({ left: '1', right: 2 }))
        ).resolves.toStrictEqual({ sum: 13, user: 'alice', label: 'sum' })
    })

    test('Testing that a streamed response is received as a Stream', async ({
        expect,
    }) => {
        await expect(
            Effect.runPromise(Stream.runCollect(getClient('alice').CountUp({ to: 3 })))
        ).resolves.toStrictEqual([{ value: 1 }, { value: 2 }, { value: 3 }])
    })

    test('Testing that a streamed request is sent from a Stream', async ({ expect }) => {
        await expect(
            Effect.runPromise(
                getClient('alice').Total(Stream.make({ value: 1 }, { value: 2 }))
            )
        ).resolves.toStrictEqual({ total: 3 })
    })

    test('Testing that a call without input needs no request', async ({ expect }) => {
        await expect(Effect.runPromise(getClient('alice').Reset())).resolves.toEqual({})
    })

    test('Testing that a handler failure answers with its status', async ({ expect }) => {
        const exit = await Effect.runPromiseExit(getClient('alice').Find({ id: '42' }))

        expect(Exit.findErrorOption(exit)).toStrictEqual(
            Option.some(
                new EffectRpcStatusError({
                    status: Status.NOT_FOUND,
                    details: 'No counter 42',
                })
            )
        )
    })

    test('Testing that a middleware rejection fails the client with its status', async ({
        expect,
    }) => {
        const exit = await Effect.runPromiseExit(getClient().Reset())

        expect(Exit.findErrorOption(exit)).toStrictEqual(
            Option.some(
                new EffectRpcStatusError({
                    status: Status.UNAUTHENTICATED,
                    details: 'Missing Authorization header',
                })
            )
        )
    })

    test('Testing that the server layer listens while its scope is open', async ({
        expect,
    }) => {
        const path = join(tmpdir(), `zod-grpc-effect-${process.pid}.sock`)

        rmSync(path, { force: true })

        const layer = EffectRpcServer.layer({
            rpcServer: new RpcServer(createServer()),
            services: [CounterService],
            address: `unix://${path}`,
        }).pipe(Layer.provide(Layer.succeed(Counter, { offset: 0 })))
        const layerChannel = createChannel(`unix://${path}`)
        const client = EffectRpcClient.new(CounterContract, layerChannel, {
            callOptions: { metadata: Metadata({ Authorization: 'alice' }) },
        })

        try {
            await expect(
                Effect.runPromise(
                    Effect.scoped(
                        Effect.gen(function* () {
                            yield* Layer.build(layer)

                            return yield* client.Add({ left: '1', right: 2 })
                        })
                    )
                )
            ).resolves.toStrictEqual({ sum: 3, user: 'alice', label: 'sum' })

            const exit = await Effect.runPromiseExit(client.Reset())

            expect(Exit.findErrorOption(exit)).toMatchObject(
                Option.some({ status: Status.UNAVAILABLE })
            )
        } finally {
            layerChannel.close()
        }
    })
})
