import { RpcService } from '#usage/classes/rpc_service'
import type { RpcEmptyMessage, RpcStream } from '#usage/types/rpc_function_implementation'
import type { RpcMiddleware } from '#usage/types/rpc_middleware'
import type { CallContext } from 'nice-grpc'
import { describe, expectTypeOf, test } from 'vitest'
import { z } from 'zod'

const Input = z.object({ count: z.string().transform(Number) })
const Output = z.object({ total: z.int() })

const callUuidMiddleware: RpcMiddleware<{}, { callUuid: string }> = async function* (
    call,
    context
) {
    return yield* call.next(call.request, { ...context, callUuid: 'uuid' })
}

const userMiddleware: RpcMiddleware<{ callUuid: string }, { user: string }> =
    async function* (call, context) {
        return yield* call.next(call.request, { ...context, user: context.callUuid })
    }

describe('RpcService', () => {
    test('Testing that a handler receives the parsed input and returns the output before parsing', () => {
        RpcService.new(
            { name: 'TestService', packageName: 'test.v1', with: [] },
            function () {
                this.newFunction(
                    { name: 'Sum', input: Input, output: Output },
                    async function (input, context) {
                        expectTypeOf(input).toEqualTypeOf<{ count: number }>()
                        expectTypeOf(context).toExtend<CallContext>()
                        expectTypeOf(this.context.input).toEqualTypeOf(Input)

                        return { total: input.count }
                    }
                )
            }
        )
    })

    test('Testing that a handler without input only receives the context', () => {
        RpcService.new(
            { name: 'TestService', packageName: 'test.v1', with: [] },
            function () {
                this.newFunction({ name: 'Ping' }, function (context) {
                    expectTypeOf(context).toExtend<CallContext>()

                    return {}
                })
            }
        )
    })

    test('Testing that streams wrap the input and the output', () => {
        RpcService.new(
            { name: 'TestService', packageName: 'test.v1', with: [] },
            function () {
                this.newFunction(
                    {
                        name: 'Sums',
                        input: Input,
                        inStream: true,
                        output: Output,
                        outStream: true,
                    },
                    async function* (inputs) {
                        expectTypeOf(inputs).toEqualTypeOf<RpcStream<{ count: number }>>()

                        for await (const input of inputs) {
                            yield { total: input.count }
                        }
                    }
                )

                this.newFunction({ name: 'Ticks', outStream: true }, async function* () {
                    yield {} satisfies RpcEmptyMessage
                })
            }
        )
    })

    test('Testing that the middlewares extend the handler context in order', () => {
        RpcService.new(
            {
                name: 'TestService',
                packageName: 'test.v1',
                with: [callUuidMiddleware, userMiddleware],
            },
            function () {
                this.newFunction({ name: 'Ping' }, function (context) {
                    expectTypeOf(context.callUuid).toEqualTypeOf<string>()
                    expectTypeOf(context.user).toEqualTypeOf<string>()

                    return {}
                })
            }
        )
    })

    test('Testing that a service bound to a server context extension can use it', () => {
        RpcService.withContext<{ callUuid: string }>().new(
            { name: 'TestService', packageName: 'test.v1', with: [userMiddleware] },
            function () {
                this.newFunction({ name: 'Ping' }, function (context) {
                    expectTypeOf(context.callUuid).toEqualTypeOf<string>()
                    expectTypeOf(context.user).toEqualTypeOf<string>()

                    return {}
                })
            }
        )
    })

    test('Testing that a middleware missing the context extension it needs is rejected', () => {
        RpcService.new(
            {
                name: 'TestService',
                packageName: 'test.v1',
                // @ts-expect-error userMiddleware needs `callUuid`, set by nothing before it
                with: [userMiddleware, callUuidMiddleware],
            },
            function () {}
        )
    })

    test('Testing that a wrong output and an unsupported schema are rejected', () => {
        RpcService.new(
            { name: 'TestService', packageName: 'test.v1', with: [] },
            function () {
                // @ts-expect-error `total` must be a number
                this.newFunction({ name: 'Sum', output: Output }, function () {
                    return { total: 'one' }
                })

                this.newFunction(
                    // @ts-expect-error a function is not a protobuf type
                    { name: 'Fn', input: z.object({ fn: z.function() }) },
                    function () {
                        return {}
                    }
                )
            }
        )
    })
})
