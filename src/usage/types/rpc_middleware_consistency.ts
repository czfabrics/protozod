import type { TypeDebuggingError } from '#core/types/type_debugging_error'
import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import type { AnyRpcMiddleware, RpcMiddleware } from '#usage/types/rpc_middleware'

export type CheckRpcMiddlewareConsistency<
    TContextExtInput extends RpcContextExt,
    TMiddlewares extends readonly AnyRpcMiddleware[],
    TRawIndex extends unknown[] = [],
    TIndex extends number = TRawIndex['length'],
> = TIndex extends TMiddlewares['length']
    ? TMiddlewares
    : TMiddlewares[TIndex] extends RpcMiddleware<
            TContextExtInput,
            infer TContextExtOutput
        >
      ? CheckRpcMiddlewareConsistency<
            TContextExtInput & TContextExtOutput,
            TMiddlewares,
            [unknown, ...TRawIndex]
        >
      : TypeDebuggingError<`The middleware at ${TIndex} needs a context extension that no middleware before it provides`>
