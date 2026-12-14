import { Proto3HttpAnnotation } from '#plugin/types/google_api_annotations'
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
import type { Proto3RpcRawFunction } from '#usage/types/functions'
import { MessageIn, MessageOut } from '#usage/types/messages'
import type { Proto3RpcRawService } from '#usage/types/services'
import type { CheckZodSchemaCompatibility } from '#zod_converter/types/check'
import type { SomeType } from 'zod/v4/core'

type RpcRegisteredFunction<TContextExt extends RpcContextExt> = {
    context: RpcFunctionContext
    handler: AnyRpcFunctionHandler<TContextExt>
}

const intoComments = function (description: string | string[] | undefined): string[] {
    if (description === undefined) {
        return []
    }

    return typeof description === 'string' ? [description] : description
}

export class RpcService<
    TContextExtInput extends RpcContextExt = {},
    TContextExtOutput extends RpcContextExt = TContextExtInput,
> {
    readonly #functions: Record<string, RpcRegisteredFunction<TContextExtOutput>> = {}

    public constructor(public readonly context: RpcServiceContext<TContextExtInput>) {}

    public get fullName(): string {
        return `${this.context.packageName}.${this.context.name}`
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
        const httpPathPrefix = this.context.http?.pathPrefix ?? this.fullName

        const functions = Object.values(this.#functions).map(
            ({ context }): Proto3RpcRawFunction => {
                const extensions = []

                if (context.http !== undefined) {
                    const { method, suffixPath } = context.http
                    const path = `/${httpPathPrefix}/${suffixPath ?? context.name}`
                    const hasBody = method !== 'get' && method !== 'delete'

                    extensions.push(
                        Proto3HttpAnnotation.useExtension({
                            [method]: path,
                            ...(hasBody ? { body: '*' } : {}),
                        } as Parameters<typeof Proto3HttpAnnotation.useExtension>[0])
                    )
                }

                return {
                    name: context.name,
                    typePrefix: context.name,
                    in:
                        context.input === undefined
                            ? undefined
                            : MessageIn.new(context.input),
                    inStream: context.inStream ?? false,
                    out:
                        context.output === undefined
                            ? undefined
                            : MessageOut.new(context.output),
                    outStream: context.outStream ?? false,
                    extensions,
                    comments: intoComments(context.description),
                }
            }
        )

        return {
            name: this.context.name,
            functions,
            comments: intoComments(this.context.description),
        }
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
        }
    }

    public static get new(): RpcServiceFactory<{}>['new'] {
        return RpcService.withContext<{}>().new
    }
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
