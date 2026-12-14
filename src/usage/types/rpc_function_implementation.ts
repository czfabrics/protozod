import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import type { RpcFunctionContext } from '#usage/types/rpc_function_context'
import type { CallContext } from 'nice-grpc'
import type { input, output, SomeType } from 'zod/v4/core'

export type RpcEmptyMessage = Record<string, never>

export type RpcStream<TValue> = AsyncIterable<TValue>

type MaybeStream<TValue, TIsStream> = TIsStream extends true ? RpcStream<TValue> : TValue

type GetRpcFunctionInput<TFunctionContext> = TFunctionContext extends {
    input?: infer TInput
    inStream?: infer TInStream
}
    ? TInput extends SomeType
        ? MaybeStream<output<TInput>, TInStream>
        : TInStream extends true
          ? RpcStream<RpcEmptyMessage>
          : undefined
    : undefined

type GetRpcFunctionOutput<TFunctionContext> = TFunctionContext extends {
    output?: infer TOutput
    outStream?: infer TOutStream
}
    ? MaybeStream<TOutput extends SomeType ? input<TOutput> : RpcEmptyMessage, TOutStream>
    : RpcEmptyMessage

type RpcFunctionResult<TOutput> =
    TOutput extends RpcStream<unknown> ? TOutput : TOutput | Promise<TOutput>

export type RpcFunctionImplementation<
    TContextExt extends RpcContextExt,
    TFunctionContext extends RpcFunctionContext,
    TInput = GetRpcFunctionInput<TFunctionContext>,
    TThis = { context: TFunctionContext },
> = [TInput] extends [undefined]
    ? (
          this: TThis,
          context: CallContext & TContextExt
      ) => RpcFunctionResult<GetRpcFunctionOutput<TFunctionContext>>
    : (
          this: TThis,
          input: TInput,
          context: CallContext & TContextExt
      ) => RpcFunctionResult<GetRpcFunctionOutput<TFunctionContext>>

export type AnyRpcFunctionHandler<TContextExt extends RpcContextExt = {}> = (
    request: unknown,
    context: CallContext & TContextExt
) => unknown
