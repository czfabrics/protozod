import type { RpcMiddleware } from '#usage/types/rpc_middleware'

export type GetRpcMiddlewareContextExtOutput<TMiddlewares extends readonly unknown[]> =
    TMiddlewares extends readonly [infer TFirst, ...infer TRest]
        ? (TFirst extends RpcMiddleware<infer _TInput, infer TOutput>
              ? TOutput
              : unknown) &
              GetRpcMiddlewareContextExtOutput<TRest>
        : unknown
