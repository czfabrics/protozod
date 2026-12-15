import type { ReadOnly } from '#core/types/read_only'
import type { PurgeUndefinedValues } from '#core/types/purge_undefined_values'
import type { CloneParams } from '#proto3_definition/types/clone'
import type { ReadOnlyProto3Extension } from '#proto3_definition/types/extension'
import type { GetNewParams } from '#proto3_definition/types/get_new_params'
import type { ReadOnlyAnyProto3Message } from '#proto3_definition/types/messages'
import type { ReadOnlyProto3ImportedType } from '#proto3_definition/types/types'
import { match } from 'ts-pattern'

export type Proto3RpcFunction = {
    internalName: 'rpc_function'
    clone(params: CloneParams<Proto3RpcFunction>): ReadOnlyProto3RpcFunction
    propagateTypePrefix(prefixList: string[]): ReadOnlyProto3RpcFunction
    getDeepMessages(): readonly ReadOnlyAnyProto3Message[]
    getDeepImportedTypes(): readonly ReadOnlyProto3ImportedType[]
    getDeepImportedTypesWithoutExtensions(): readonly ReadOnlyProto3ImportedType[]
    /**
     * @example 'GetUsers'
     */
    name: string
    typePrefix: string | null
    in: ReadOnlyAnyProto3Message | ReadOnlyProto3ImportedType
    inStream: boolean
    out: ReadOnlyAnyProto3Message | ReadOnlyProto3ImportedType
    outStream: boolean
    extensions: readonly ReadOnlyProto3Extension[]
    comments: readonly string[]
}
export type ReadOnlyProto3RpcFunction = ReadOnly<Proto3RpcFunction>

export const Proto3RpcFunction = {
    new: function (params: GetNewParams<Proto3RpcFunction>): ReadOnlyProto3RpcFunction {
        return {
            internalName: 'rpc_function',
            clone(
                this: ReadOnlyProto3RpcFunction,
                params: PurgeUndefinedValues<CloneParams<Proto3RpcFunction>>
            ): ReadOnlyProto3RpcFunction {
                return {
                    ...this,
                    ...params,
                }
            },
            propagateTypePrefix(
                this: ReadOnlyProto3RpcFunction,
                prefixList: string[]
            ): ReadOnlyProto3RpcFunction {
                const newIn = match(params.in)
                    .with(
                        { internalName: 'message' },
                        { internalName: 'enum' },
                        (message) => {
                            if (this.typePrefix === null) {
                                return message.addPrefix(prefixList)
                            }

                            return message.addPrefix([...prefixList, this.typePrefix])
                        }
                    )
                    .with({ internalName: 'imported_type' }, (type) => type)
                    .exhaustive()

                const newOut = match(params.out)
                    .with(
                        { internalName: 'message' },
                        { internalName: 'enum' },
                        (message) => {
                            if (this.typePrefix === null) {
                                return message.addPrefix(prefixList)
                            }

                            return message.addPrefix([...prefixList, this.typePrefix])
                        }
                    )
                    .with({ internalName: 'imported_type' }, (type) => type)
                    .exhaustive()

                return this.clone({
                    in: newIn,
                    out: newOut,
                })
            },
            getDeepMessages() {
                return [...this.in.getDeepMessages(), ...this.out.getDeepMessages()]
            },
            getDeepImportedTypes() {
                return [
                    ...this.in.getDeepImportedTypes(),
                    ...this.out.getDeepImportedTypes(),
                    ...this.extensions.map((extension) =>
                        extension.getDeepImportedTypes()
                    ),
                ].flat()
            },
            getDeepImportedTypesWithoutExtensions() {
                return [
                    ...this.in.getDeepImportedTypesWithoutExtensions(),
                    ...this.out.getDeepImportedTypesWithoutExtensions(),
                ]
            },
            ...params,
        }
    },
} as const
