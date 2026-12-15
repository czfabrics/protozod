import type { CheckRpcMiddlewareConsistency } from '#usage/types/rpc_middleware_consistency'
import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import type { RpcFunctionContext } from '#usage/types/rpc_function_context'
import type {
    AnyRpcFunctionHandler,
    RpcFunctionImplementation,
} from '#usage/types/rpc_function_implementation'
import type { AnyRpcMiddleware } from '#usage/types/rpc_middleware'
import type { GetRpcMiddlewareContextExtOutput } from '#usage/types/rpc_middleware_context_ext_output'
import type { RpcServiceContext } from '#usage/types/rpc_service_context'
import { RpcContract, type RpcContractFunctions } from '#usage/types/rpc_contract'
import type { Proto3RpcRawService } from '#usage/types/services'
import type { CheckZodSchemaCompatibility } from '#zod_converter/types/check'
import type { SomeType } from 'zod/v4/core'

type RpcRegisteredFunction<TContextExt extends RpcContextExt> = {
    context: RpcFunctionContext
    handler: AnyRpcFunctionHandler<TContextExt>
}

export class RpcService<
    TContextExtInput extends RpcContextExt = {},
    TContextExtOutput extends RpcContextExt = TContextExtInput,
> {
    readonly #functions: Record<string, RpcRegisteredFunction<TContextExtOutput>> = {}

    public constructor(public readonly context: RpcServiceContext<TContextExtInput>) {}

    public get fullName(): string {
        return RpcContract.getFullName(this.contract)
    }

    public get contract(): RpcContract {
        const { with: _middlewares, ...description } = this.context

        return {
            ...description,
            functions: Object.fromEntries(
                Object.entries(this.#functions).map(([name, { context }]) => {
                    const { name: _name, ...rpcFunction } = context

                    return [name, rpcFunction]
                })
            ),
        }
    }

    public get functions(): Readonly<Record<string, RpcFunctionContext>> {
        return Object.fromEntries(
            Object.entries(this.#functions).map(([name, { context }]) => [name, context])
        )
    }

    public get implementations(): Readonly<
        Record<string, AnyRpcFunctionHandler<TContextExtOutput>>
    > {
        return Object.fromEntries(
            Object.entries(this.#functions).map(([name, { handler }]) => [name, handler])
        )
    }

    protected newFunction<
        const TInput extends SomeType,
        const TOutput extends SomeType,
        const TFunctionContext extends RpcFunctionContext<TInput, TOutput>,
    >(
        context: TFunctionContext & {
            input?: CheckZodSchemaCompatibility<'IN', TInput>
            output?: CheckZodSchemaCompatibility<'OUT', TOutput>
        },
        implementation: RpcFunctionImplementation<TContextExtOutput, TFunctionContext>
    ): void {
        if (context.name in this.#functions) {
            throw new Error(
                `Function "${context.name}" is already registered in "${this.fullName}"`
            )
        }

        const bound = (implementation as (...args: unknown[]) => unknown).bind({
            context,
        })
        const hasInput = context.input !== undefined || context.inStream === true

        this.#functions[context.name] = {
            context,
            handler: hasInput ? bound : (_request, callContext) => bound(callContext),
        }
    }

    public intoRawService(): Proto3RpcRawService {
        return RpcContract.intoRawService(this.contract)
    }

    public static withContext<
        TContextExtInput extends RpcContextExt,
    >(): RpcServiceFactory<TContextExtInput> {
        return {
            new: (context, extendFn) => {
                return class extends RpcService<TContextExtInput> {
                    public constructor() {
                        super(context as RpcServiceContext<TContextExtInput>)
                        extendFn.call(this as never)
                    }
                } as never
            },
            implement: (contract, context, handlers) => {
                return class extends RpcService<TContextExtInput> {
                    public constructor() {
                        super({
                            ...contract,
                            with: context.with,
                        } as RpcServiceContext<TContextExtInput>)

                        for (const [name, rpcFunction] of Object.entries(
                            contract.functions
                        )) {
                            this.newFunction(
                                { ...rpcFunction, name } as never,
                                handlers[name] as never
                            )
                        }
                    }
                } as never
            },
        }
    }

    public static get new(): RpcServiceFactory<{}>['new'] {
        return RpcService.withContext<{}>().new
    }

    public static get implement(): RpcServiceFactory<{}>['implement'] {
        return RpcService.withContext<{}>().implement
    }
}

export type RpcContractImplementation<
    TContextExt extends RpcContextExt,
    TFunctions extends RpcContractFunctions,
> = {
    [TName in keyof TFunctions & string]: RpcFunctionImplementation<
        TContextExt,
        TFunctions[TName] & { name: TName }
    >
}

export type RpcServiceFactory<TContextExtInput extends RpcContextExt> = {
    new: <
        const TMiddlewares extends readonly AnyRpcMiddleware[],
        TContextExtOutput extends RpcContextExt = TContextExtInput &
            GetRpcMiddlewareContextExtOutput<TMiddlewares>,
    >(
        context: Omit<RpcServiceContext<TContextExtInput>, 'with'> & {
            with: TMiddlewares &
                CheckRpcMiddlewareConsistency<TContextExtInput, TMiddlewares>
        },
        extendFn: (this: RpcService<TContextExtInput, TContextExtOutput>) => void
    ) => RpcServiceClass<TContextExtInput, TContextExtOutput>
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
        handlers: RpcContractImplementation<TContextExtOutput, TFunctions>
    ) => RpcServiceClass<TContextExtInput, TContextExtOutput>
}

export interface RpcServiceClass<
    TContextExtInput extends RpcContextExt = {},
    TContextExtOutput extends RpcContextExt = {},
> {
    new (): RpcService<TContextExtInput, TContextExtOutput>
    prototype: RpcService<TContextExtInput, TContextExtOutput>
}

// oxlint-disable-next-line typescript/no-explicit-any
export type AnyRpcService = RpcService<any, any>
