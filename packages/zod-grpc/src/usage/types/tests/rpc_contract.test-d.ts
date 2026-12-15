import { RpcService } from '#usage/classes/rpc_service'
import type { RpcClient } from '#usage/types/rpc_client'
import { RpcContract } from '#usage/types/rpc_contract'
import type { RpcEmptyMessage, RpcStream } from '#usage/types/rpc_function_implementation'
import type { RpcMiddleware } from '#usage/types/rpc_middleware'
import type { CallContext, CallOptions } from 'nice-grpc'
import { describe, expectTypeOf, test } from 'vitest'
import { z } from 'zod'

const Input = z.object({ count: z.string().transform(Number) })
const Output = z.object({ total: z.int(), label: z.string().default('none') })

const SumContract = RpcContract.new({
    name: 'SumService',
    packageName: 'test.v1',
    functions: {
        Sum: { input: Input, output: Output, http: { method: 'post' } },
        Sums: { input: Input, inStream: true, output: Output, outStream: true },
        Ping: {},
    },
})

const userMiddleware: RpcMiddleware<{}, { user: string }> = async function* (
    call,
    context
) {
    return yield* call.next(call.request, { ...context, user: 'user' })
}

describe('RpcContract', () => {
    test('Testing that an unsupported schema is rejected', () => {
        RpcContract.new({
            name: 'TestService',
            packageName: 'test.v1',
            functions: {
                // @ts-expect-error a function is not a protobuf type
                Fn: { input: z.object({ fn: z.function() }) },
            },
        })
    })
})

describe('RpcService.implement', () => {
    test('Testing that the handlers are typed from the contract and the middlewares', () => {
        RpcService.implement(
            SumContract,
            { with: [userMiddleware] },
            {
                async Sum(input, context) {
                    expectTypeOf(input).toEqualTypeOf<{ count: number }>()
                    expectTypeOf(context).toExtend<CallContext & { user: string }>()
                    expectTypeOf(this.context.input).toEqualTypeOf(Input)

                    return { total: input.count }
                },
                async *Sums(inputs) {
                    expectTypeOf(inputs).toEqualTypeOf<RpcStream<{ count: number }>>()

                    for await (const input of inputs) {
                        yield { total: input.count }
                    }
                },
                Ping(context) {
                    expectTypeOf(context.user).toEqualTypeOf<string>()

                    return {}
                },
            }
        )
    })

    test('Testing that a missing handler is rejected', () => {
        RpcService.implement(
            SumContract,
            { with: [] },
            // @ts-expect-error `Sums` and `Ping` are not implemented
            {
                async Sum(input) {
                    return { total: input.count }
                },
            }
        )
    })
})

describe('RpcClient', () => {
    test('Testing that the methods take the input before parsing and return the parsed output', () => {
        type Client = RpcClient<typeof SumContract>

        expectTypeOf<Client['Sum']>().toEqualTypeOf<
            (
                request: { count: string },
                options?: CallOptions
            ) => Promise<{ total: number; label: string }>
        >()
        expectTypeOf<Client['Sums']>().toEqualTypeOf<
            (
                requests: RpcStream<{ count: string }>,
                options?: CallOptions
            ) => RpcStream<{ total: number; label: string }>
        >()
        expectTypeOf<Client['Ping']>().toEqualTypeOf<
            (request?: RpcEmptyMessage, options?: CallOptions) => Promise<RpcEmptyMessage>
        >()
    })
})
