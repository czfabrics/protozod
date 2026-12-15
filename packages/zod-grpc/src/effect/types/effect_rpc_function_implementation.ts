import type { EffectRpcStatusError } from '#effect/classes/effect_rpc_status_error'
import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import type { RpcContractFunctions } from '#usage/types/rpc_contract'
import type { RpcFunctionContext } from '#usage/types/rpc_function_context'
import type { RpcEmptyMessage } from '#usage/types/rpc_function_implementation'
import type { Effect, Stream } from 'effect'
import type { CallContext } from 'nice-grpc'
import type { input, output, SomeType } from 'zod/v4/core'

type MaybeEffectStream<TValue, TIsStream> = TIsStream extends true
    ? Stream.Stream<TValue>
    : TValue

type GetEffectRpcFunctionInput<TFunctionContext> = TFunctionContext extends {
    input?: infer TInput
    inStream?: infer TInStream
}
    ? TInput extends SomeType
        ? MaybeEffectStream<output<TInput>, TInStream>
        : TInStream extends true
          ? Stream.Stream<RpcEmptyMessage>
          : undefined
    : undefined

type GetEffectRpcFunctionResult<TFunctionContext, R> = TFunctionContext extends {
    output?: infer TOutput
    outStream?: infer TOutStream
}
    ? TOutStream extends true
        ? Stream.Stream<
              TOutput extends SomeType ? input<TOutput> : RpcEmptyMessage,
              EffectRpcStatusError,
              R
          >
        : Effect.Effect<
              TOutput extends SomeType ? input<TOutput> : RpcEmptyMessage,
              EffectRpcStatusError,
              R
          >
    : Effect.Effect<RpcEmptyMessage, EffectRpcStatusError, R>

export type EffectRpcFunctionImplementation<
    TContextExt extends RpcContextExt,
    TFunctionContext extends RpcFunctionContext,
    R,
    TInput = GetEffectRpcFunctionInput<TFunctionContext>,
> = [TInput] extends [undefined]
    ? (
          context: CallContext & TContextExt
      ) => GetEffectRpcFunctionResult<TFunctionContext, R>
    : (
          input: TInput,
          context: CallContext & TContextExt
      ) => GetEffectRpcFunctionResult<TFunctionContext, R>

export type EffectRpcContractImplementation<
    TContextExt extends RpcContextExt,
    TFunctions extends RpcContractFunctions,
    R,
> = {
    [TName in keyof TFunctions & string]: EffectRpcFunctionImplementation<
        TContextExt,
        TFunctions[TName] & { name: TName },
        R
    >
}
