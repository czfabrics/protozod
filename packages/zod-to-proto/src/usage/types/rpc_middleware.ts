import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import type { ServerMiddleware } from 'nice-grpc'

export type RpcMiddleware<
    TContextExtInput extends RpcContextExt = {},
    TContextExtOutput extends RpcContextExt = {},
> = ServerMiddleware<TContextExtOutput, TContextExtInput>

// oxlint-disable-next-line typescript/no-explicit-any
export type AnyRpcMiddleware = RpcMiddleware<any, any>
