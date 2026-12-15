import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import {
    RpcContract,
    type RpcContractFunction,
    type RpcContractFunctions,
} from '#usage/types/rpc_contract'
import type { RpcEmptyMessage, RpcStream } from '#usage/types/rpc_function_implementation'
import type { RuntimeSettings } from '#usage/types/runtime_settings'
import { createClient, type CallOptions, type Channel } from 'nice-grpc'
import type { input, output, SomeType } from 'zod/v4/core'

type GetRpcClientRequest<TFunction> = TFunction extends {
    input: infer TInput extends SomeType
}
    ? input<TInput>
    : RpcEmptyMessage

type GetRpcClientResponse<TFunction> = TFunction extends {
    output: infer TOutput extends SomeType
}
    ? output<TOutput>
    : RpcEmptyMessage

type GetRpcClientResult<TFunction> = TFunction extends { outStream: true }
    ? RpcStream<GetRpcClientResponse<TFunction>>
    : Promise<GetRpcClientResponse<TFunction>>

export type RpcClientMethod<TFunction extends RpcContractFunction> = TFunction extends {
    inStream: true
}
    ? (
          requests: RpcStream<GetRpcClientRequest<TFunction>>,
          options?: CallOptions
      ) => GetRpcClientResult<TFunction>
    : TFunction extends { input: SomeType }
      ? (
            request: GetRpcClientRequest<TFunction>,
            options?: CallOptions
        ) => GetRpcClientResult<TFunction>
      : (
            request?: RpcEmptyMessage,
            options?: CallOptions
        ) => GetRpcClientResult<TFunction>

export type RpcClient<TContract extends RpcContract> =
    TContract extends RpcContract<infer TFunctions>
        ? { readonly [TName in keyof TFunctions]: RpcClientMethod<TFunctions[TName]> }
        : never

export type RpcClientOptions = {
    callOptions?: CallOptions
    settings?: Partial<RuntimeSettings>
}

type RawClientMethod = (request: unknown, options?: CallOptions) => unknown

export const RpcClient = {
    new: function <const TFunctions extends RpcContractFunctions>(
        contract: RpcContract<TFunctions>,
        channel: Channel,
        options?: RpcClientOptions
    ): RpcClient<RpcContract<TFunctions>> {
        const fullName = RpcContract.getFullName(contract)
        const runtime = zodToRuntime(
            {
                packageName: contract.packageName,
                services: [RpcContract.intoRawService(contract)],
            },
            options?.settings
        )

        const client = createClient(runtime.services[fullName]!, channel, {
            '*': options?.callOptions,
        }) as unknown as Record<string, RawClientMethod>

        return Object.fromEntries(
            Object.entries(contract.functions).map(([name, rpcFunction]) => {
                const method = client[name]!
                const hasInput =
                    rpcFunction.input !== undefined || rpcFunction.inStream === true

                return [
                    name,
                    hasInput
                        ? method
                        : (request?: RpcEmptyMessage, callOptions?: CallOptions) =>
                              method(request ?? {}, callOptions),
                ]
            })
        ) as RpcClient<RpcContract<TFunctions>>
    },
}
