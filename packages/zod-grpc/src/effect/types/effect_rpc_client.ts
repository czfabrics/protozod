import { EffectRpcStatusError } from '#effect/classes/effect_rpc_status_error'
import { RpcClient, type RpcClientOptions } from '#usage/types/rpc_client'
import type {
    RpcContract,
    RpcContractFunction,
    RpcContractFunctions,
} from '#usage/types/rpc_contract'
import type { RpcEmptyMessage } from '#usage/types/rpc_function_implementation'
import { Effect, Stream } from 'effect'
import { ClientError, Status, type CallOptions, type Channel } from 'nice-grpc'
import type { input, output, SomeType } from 'zod/v4/core'

type GetEffectRpcClientRequest<TFunction> = TFunction extends {
    input: infer TInput extends SomeType
}
    ? input<TInput>
    : RpcEmptyMessage

type GetEffectRpcClientResponse<TFunction> = TFunction extends {
    output: infer TOutput extends SomeType
}
    ? output<TOutput>
    : RpcEmptyMessage

type GetEffectRpcClientResult<TFunction> = TFunction extends { outStream: true }
    ? Stream.Stream<GetEffectRpcClientResponse<TFunction>, EffectRpcStatusError>
    : Effect.Effect<GetEffectRpcClientResponse<TFunction>, EffectRpcStatusError>

export type EffectRpcClientMethod<TFunction extends RpcContractFunction> =
    TFunction extends { inStream: true }
        ? (
              requests: Stream.Stream<GetEffectRpcClientRequest<TFunction>>,
              options?: CallOptions
          ) => GetEffectRpcClientResult<TFunction>
        : TFunction extends { input: SomeType }
          ? (
                request: GetEffectRpcClientRequest<TFunction>,
                options?: CallOptions
            ) => GetEffectRpcClientResult<TFunction>
          : (
                request?: RpcEmptyMessage,
                options?: CallOptions
            ) => GetEffectRpcClientResult<TFunction>

export type EffectRpcClient<TContract extends RpcContract> =
    TContract extends RpcContract<infer TFunctions>
        ? {
              readonly [TName in keyof TFunctions]: EffectRpcClientMethod<
                  TFunctions[TName]
              >
          }
        : never

type RawClientMethod = (request: unknown, options?: CallOptions) => unknown

const getStatusError = function (error: unknown): EffectRpcStatusError {
    return error instanceof ClientError
        ? new EffectRpcStatusError({ status: error.code, details: error.details })
        : new EffectRpcStatusError({ status: Status.UNKNOWN, details: String(error) })
}

export const EffectRpcClient = {
    new: function <const TFunctions extends RpcContractFunctions>(
        contract: RpcContract<TFunctions>,
        channel: Channel,
        options?: RpcClientOptions
    ): EffectRpcClient<RpcContract<TFunctions>> {
        const client = RpcClient.new(contract, channel, options) as unknown as Record<
            string,
            RawClientMethod
        >

        return Object.fromEntries(
            Object.entries(contract.functions).map(([name, rpcFunction]) => {
                const method = client[name]!
                const getRequest = (request: unknown): unknown =>
                    rpcFunction.inStream === true
                        ? Stream.toAsyncIterable(request as Stream.Stream<unknown>)
                        : request

                return [
                    name,
                    rpcFunction.outStream === true
                        ? (request?: unknown, callOptions?: CallOptions) =>
                              Stream.suspend(() =>
                                  Stream.fromAsyncIterable(
                                      method(
                                          getRequest(request),
                                          callOptions
                                      ) as AsyncIterable<unknown>,
                                      getStatusError
                                  )
                              )
                        : (request?: unknown, callOptions?: CallOptions) =>
                              Effect.tryPromise({
                                  try: (signal) =>
                                      method(getRequest(request), {
                                          ...callOptions,
                                          signal,
                                      }) as Promise<unknown>,
                                  catch: getStatusError,
                              }),
                ]
            })
        ) as EffectRpcClient<RpcContract<TFunctions>>
    },
}
