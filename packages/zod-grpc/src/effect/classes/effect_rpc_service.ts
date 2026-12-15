import type { EffectRpcStatusError } from '#effect/classes/effect_rpc_status_error'
import { getServerError } from '#effect/helpers/get_server_error'
import type {
    EffectRpcContractImplementation,
    EffectRpcFunctionImplementation,
} from '#effect/types/effect_rpc_function_implementation'
import { RpcService } from '#usage/classes/rpc_service'
import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import type { RpcContract, RpcContractFunctions } from '#usage/types/rpc_contract'
import type { RpcFunctionContext } from '#usage/types/rpc_function_context'
import type { AnyRpcMiddleware } from '#usage/types/rpc_middleware'
import type { CheckRpcMiddlewareConsistency } from '#usage/types/rpc_middleware_consistency'
import type { GetRpcMiddlewareContextExtOutput } from '#usage/types/rpc_middleware_context_ext_output'
import type { RpcServiceContext } from '#usage/types/rpc_service_context'
import type { CheckZodSchemaCompatibility } from '@czfabrics/zod-to-proto'
import { Effect, Exit, Stream, type Context } from 'effect'
import type { CallContext } from 'nice-grpc'
import type { SomeType } from 'zod/v4/core'

//// Drops the static factories of RpcService, which EffectRpcService redefines with other types
const RpcServiceBase: new <
    TContextExtInput extends RpcContextExt,
    TContextExtOutput extends RpcContextExt,
>(
    context: RpcServiceContext<TContextExtInput>
) => RpcService<TContextExtInput, TContextExtOutput> = RpcService

export class EffectRpcService<
    TContextExtInput extends RpcContextExt = {},
    TContextExtOutput extends RpcContextExt = TContextExtInput,
    R = never,
> extends RpcServiceBase<TContextExtInput, TContextExtOutput> {
    readonly #runtimeContext: Context.Context<R>

    public constructor(
        context: RpcServiceContext<TContextExtInput>,
        runtimeContext: Context.Context<R>
    ) {
        super(context)

        this.#runtimeContext = runtimeContext
    }

    protected newEffectFunction<
        const TInput extends SomeType,
        const TOutput extends SomeType,
        const TFunctionContext extends RpcFunctionContext<TInput, TOutput>,
    >(
        context: TFunctionContext & {
            input?: CheckZodSchemaCompatibility<'IN', TInput>
            output?: CheckZodSchemaCompatibility<'OUT', TOutput>
        },
        implementation: EffectRpcFunctionImplementation<
            TContextExtOutput,
            TFunctionContext,
            R
        >
    ): void {
        const run = (result: unknown, callContext: CallContext): unknown =>
            context.outStream === true
                ? this.#runStream(
                      result as Stream.Stream<unknown, EffectRpcStatusError, R>
                  )
                : this.#runEffect(
                      result as Effect.Effect<unknown, EffectRpcStatusError, R>,
                      callContext.signal
                  )
        const call = implementation as (...args: unknown[]) => unknown
        const hasInput = context.input !== undefined || context.inStream === true

        const handler = hasInput
            ? (request: unknown, callContext: CallContext) =>
                  run(
                      call(
                          context.inStream === true
                              ? Stream.fromAsyncIterable(
                                    request as AsyncIterable<unknown>,
                                    (error) => error
                                ).pipe(Stream.orDie)
                              : request,
                          callContext
                      ),
                      callContext
                  )
            : (callContext: CallContext) => run(call(callContext), callContext)

        this.newFunction(context as never, handler as never)
    }

    async #runEffect(
        effect: Effect.Effect<unknown, EffectRpcStatusError, R>,
        signal: AbortSignal
    ): Promise<unknown> {
        const exit = await Effect.runPromiseExitWith(this.#runtimeContext)(effect, {
            signal,
        })

        if (Exit.isSuccess(exit)) {
            return exit.value
        }

        throw getServerError(exit.cause)
    }

    #runStream(
        stream: Stream.Stream<unknown, EffectRpcStatusError, R>
    ): AsyncIterable<unknown> {
        return Stream.toAsyncIterableWith(
            stream.pipe(Stream.catchCause((cause) => Stream.die(getServerError(cause)))),
            this.#runtimeContext
        )
    }

    public static withContext<
        TContextExtInput extends RpcContextExt,
        R = never,
    >(): EffectRpcServiceFactory<TContextExtInput, R> {
        return {
            new: (context, extendFn) => {
                return class extends EffectRpcService<
                    TContextExtInput,
                    RpcContextExt,
                    R
                > {
                    public constructor(runtimeContext: Context.Context<R>) {
                        super(
                            context as RpcServiceContext<TContextExtInput>,
                            runtimeContext
                        )
                        extendFn.call(this as never)
                    }
                } as never
            },
            implement: (contract, context, handlers) => {
                return class extends EffectRpcService<
                    TContextExtInput,
                    RpcContextExt,
                    R
                > {
                    public constructor(runtimeContext: Context.Context<R>) {
                        super(
                            {
                                ...contract,
                                with: context.with,
                            } as RpcServiceContext<TContextExtInput>,
                            runtimeContext
                        )

                        for (const [name, rpcFunction] of Object.entries(
                            contract.functions
                        )) {
                            this.newEffectFunction(
                                { ...rpcFunction, name } as never,
                                handlers[name] as never
                            )
                        }
                    }
                } as never
            },
        }
    }

    public static get new(): EffectRpcServiceFactory<{}, never>['new'] {
        return EffectRpcService.withContext<{}>().new
    }

    public static get implement(): EffectRpcServiceFactory<{}, never>['implement'] {
        return EffectRpcService.withContext<{}>().implement
    }
}

export type EffectRpcServiceFactory<TContextExtInput extends RpcContextExt, R> = {
    new: <
        const TMiddlewares extends readonly AnyRpcMiddleware[],
        TContextExtOutput extends RpcContextExt = TContextExtInput &
            GetRpcMiddlewareContextExtOutput<TMiddlewares>,
    >(
        context: Omit<RpcServiceContext<TContextExtInput>, 'with'> & {
            with: TMiddlewares &
                CheckRpcMiddlewareConsistency<TContextExtInput, TMiddlewares>
        },
        extendFn: (this: EffectRpcService<TContextExtInput, TContextExtOutput, R>) => void
    ) => EffectRpcServiceClass<TContextExtInput, TContextExtOutput, R>
    implement: <
        const TFunctions extends RpcContractFunctions,
        const TMiddlewares extends readonly AnyRpcMiddleware[],
        TContextExtOutput extends RpcContextExt = TContextExtInput &
            GetRpcMiddlewareContextExtOutput<TMiddlewares>,
    >(
        contract: RpcContract<TFunctions>,
        context: {
            with: TMiddlewares &
                CheckRpcMiddlewareConsistency<TContextExtInput, TMiddlewares>
        },
        handlers: EffectRpcContractImplementation<TContextExtOutput, TFunctions, R>
    ) => EffectRpcServiceClass<TContextExtInput, TContextExtOutput, R>
}

export interface EffectRpcServiceClass<
    TContextExtInput extends RpcContextExt = {},
    TContextExtOutput extends RpcContextExt = {},
    R = never,
> {
    new (
        runtimeContext: Context.Context<R>
    ): EffectRpcService<TContextExtInput, TContextExtOutput, R>
    prototype: EffectRpcService<TContextExtInput, TContextExtOutput, R>
}

// oxlint-disable-next-line typescript/no-explicit-any
export type AnyEffectRpcServiceClass = EffectRpcServiceClass<any, any, any>
