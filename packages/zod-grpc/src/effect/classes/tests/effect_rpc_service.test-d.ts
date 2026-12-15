import { EffectRpcService } from '#effect/classes/effect_rpc_service'
import type { EffectRpcStatusError } from '#effect/classes/effect_rpc_status_error'
import { EffectRpcClient } from '#effect/types/effect_rpc_client'
import { RpcContract } from '#usage/types/rpc_contract'
import { Context, Effect, Stream } from 'effect'
import { createChannel } from 'nice-grpc'
import { describe, expectTypeOf, test } from 'vitest'
import { z } from 'zod'

class Counter extends Context.Service<Counter, { offset: number }>()('Counter') {}

class Clock extends Context.Service<Clock, { now: number }>()('Clock') {}

const CounterContract = RpcContract.new({
    name: 'CounterService',
    packageName: 'test.v1',
    functions: {
        Add: {
            input: z.object({ count: z.string().transform(Number) }),
            output: z.object({ total: z.int() }),
        },
        CountUp: {
            output: z.object({ value: z.int() }),
            outStream: true,
        },
    },
})

describe('EffectRpcService', () => {
    test('Testing that a missing handler is rejected', () => {
        EffectRpcService.implement(
            CounterContract,
            { with: [] },
            // @ts-expect-error `CountUp` has no handler
            {
                Add: (input) => Effect.succeed({ total: input.count }),
            }
        )
    })

    test('Testing that a handler returning a Promise instead of an Effect is rejected', () => {
        EffectRpcService.implement(
            CounterContract,
            { with: [] },
            {
                // @ts-expect-error a handler returns an Effect
                Add: async (input) => ({ total: input.count }),
                CountUp: () => Stream.make({ value: 1 }),
            }
        )
    })

    test('Testing that a handler failing with another error than EffectRpcStatusError is rejected', () => {
        EffectRpcService.implement(
            CounterContract,
            { with: [] },
            {
                // @ts-expect-error only EffectRpcStatusError can fail a handler
                Add: () => Effect.fail(new Error('Boom')),
                CountUp: () => Stream.make({ value: 1 }),
            }
        )
    })

    test('Testing that a handler requiring a service missing from R is rejected', () => {
        EffectRpcService.withContext<{}, Counter>().implement(
            CounterContract,
            { with: [] },
            {
                Add: (input) =>
                    Effect.gen(function* () {
                        const counter = yield* Counter

                        return { total: input.count + counter.offset }
                    }),
                CountUp: () =>
                    // @ts-expect-error `Clock` is not part of the declared requirement
                    Stream.fromEffect(
                        Effect.gen(function* () {
                            const clock = yield* Clock

                            return { value: clock.now }
                        })
                    ),
            }
        )
    })

    test('Testing that the client methods return an Effect or a Stream failing with EffectRpcStatusError', () => {
        const client = EffectRpcClient.new(CounterContract, createChannel('localhost:0'))

        expectTypeOf(client.Add).parameter(0).toEqualTypeOf<{ count: string }>()
        expectTypeOf(client.Add).returns.toEqualTypeOf<
            Effect.Effect<{ total: number }, EffectRpcStatusError>
        >()
        expectTypeOf(client.CountUp).returns.toEqualTypeOf<
            Stream.Stream<{ value: number }, EffectRpcStatusError>
        >()
    })
})
