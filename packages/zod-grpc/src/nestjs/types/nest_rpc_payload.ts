import type { RpcContract } from '#usage/types/rpc_contract'
import type { RpcEmptyMessage } from '#usage/types/rpc_function_implementation'
import type { Observable } from 'rxjs'
import type { input, output, SomeType } from 'zod/v4/core'

type GetNestRpcInput<TFunction> = TFunction extends {
    input?: infer TInput
    inStream?: infer TInStream
}
    ? TInput extends SomeType
        ? TInStream extends true
            ? Observable<output<TInput>>
            : output<TInput>
        : TInStream extends true
          ? Observable<RpcEmptyMessage>
          : RpcEmptyMessage
    : RpcEmptyMessage

type GetNestRpcOutput<TFunction> = TFunction extends {
    output?: infer TOutput
    outStream?: infer TOutStream
}
    ? TOutStream extends true
        ? Observable<TOutput extends SomeType ? input<TOutput> : RpcEmptyMessage>
        : TOutput extends SomeType
          ? input<TOutput> | Promise<input<TOutput>> | Observable<input<TOutput>>
          : RpcEmptyMessage | Promise<RpcEmptyMessage> | Observable<RpcEmptyMessage>
    : RpcEmptyMessage

export type NestRpcInput<
    TContract extends RpcContract,
    TName extends keyof TContract['functions'],
> = GetNestRpcInput<TContract['functions'][TName]>

export type NestRpcOutput<
    TContract extends RpcContract,
    TName extends keyof TContract['functions'],
> = GetNestRpcOutput<TContract['functions'][TName]>
