import type { RpcFunctionContext } from '#usage/types/rpc_function_context'
import type { RpcServiceDescription } from '#usage/types/rpc_service_context'
import {
    type CheckZodSchemaCompatibility,
    MessageIn,
    MessageOut,
    Proto3HttpAnnotation,
    type Proto3RpcRawFunction,
    type Proto3RpcRawService,
} from '@czfabrics/zod-to-proto'
import type { SomeType } from 'zod/v4/core'

export type RpcContractFunction = Omit<RpcFunctionContext, 'name'>

export type RpcContractFunctions = { readonly [name: string]: RpcContractFunction }

export type RpcContract<TFunctions extends RpcContractFunctions = RpcContractFunctions> =
    RpcServiceDescription & {
        functions: TFunctions
    }

type CheckRpcContractFunction<TFunction> = TFunction &
    (TFunction extends { input: infer TInput extends SomeType }
        ? { input: CheckZodSchemaCompatibility<'IN', TInput> }
        : unknown) &
    (TFunction extends { output: infer TOutput extends SomeType }
        ? { output: CheckZodSchemaCompatibility<'OUT', TOutput> }
        : unknown)

export type CheckRpcContractFunctions<TFunctions extends RpcContractFunctions> = {
    [TName in keyof TFunctions]: CheckRpcContractFunction<TFunctions[TName]>
}

const intoComments = function (description: string | string[] | undefined): string[] {
    if (description === undefined) {
        return []
    }

    return typeof description === 'string' ? [description] : description
}

export const RpcContract = {
    new: function <const TFunctions extends RpcContractFunctions>(
        contract: RpcServiceDescription & {
            functions: TFunctions & CheckRpcContractFunctions<TFunctions>
        }
    ): RpcContract<TFunctions> {
        return contract
    },
    getFullName: function (contract: RpcContract): string {
        return `${contract.packageName}.${contract.name}`
    },
    intoRawService: function (contract: RpcContract): Proto3RpcRawService {
        const httpPathPrefix =
            contract.http?.pathPrefix ?? RpcContract.getFullName(contract)

        const functions = Object.entries(contract.functions).map(
            ([name, rpcFunction]): Proto3RpcRawFunction => {
                const extensions = []

                if (rpcFunction.http !== undefined) {
                    const { method, suffixPath } = rpcFunction.http
                    const path = `/${httpPathPrefix}/${suffixPath ?? name}`
                    const hasBody = method !== 'get' && method !== 'delete'

                    extensions.push(
                        Proto3HttpAnnotation.useExtension({
                            [method]: path,
                            ...(hasBody ? { body: '*' } : {}),
                        } as Parameters<typeof Proto3HttpAnnotation.useExtension>[0])
                    )
                }

                return {
                    name,
                    typePrefix: name,
                    in:
                        rpcFunction.input === undefined
                            ? undefined
                            : MessageIn.new(rpcFunction.input),
                    inStream: rpcFunction.inStream ?? false,
                    out:
                        rpcFunction.output === undefined
                            ? undefined
                            : MessageOut.new(rpcFunction.output),
                    outStream: rpcFunction.outStream ?? false,
                    extensions,
                    comments: intoComments(rpcFunction.description),
                }
            }
        )

        return {
            name: contract.name,
            functions,
            comments: intoComments(contract.description),
        }
    },
}
