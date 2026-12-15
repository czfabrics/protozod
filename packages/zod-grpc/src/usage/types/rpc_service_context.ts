import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import type { RpcMiddleware } from '#usage/types/rpc_middleware'

export type RpcServiceDescription = {
    name: string
    description?: string | string[]
    packageName: string
    http?: {
        pathPrefix?: string
    }
}

export type RpcServiceContext<TContextExt extends RpcContextExt = {}> =
    RpcServiceDescription & {
        with: readonly RpcMiddleware<TContextExt>[]
    }
