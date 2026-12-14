import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import type { RpcMiddleware } from '#usage/types/rpc_middleware'

export type RpcServiceContext<TContextExt extends RpcContextExt = {}> = {
    name: string
    description?: string | string[]
    packageName: string
    http?: {
        pathPrefix?: string
    }
    with: readonly RpcMiddleware<TContextExt>[]
}
