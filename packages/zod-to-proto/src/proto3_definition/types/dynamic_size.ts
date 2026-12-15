import type { PurgeUndefinedValues } from '#core/types/purge_undefined_values'
import type { ReadOnly } from '#core/types/read_only'
import type { CloneParams } from '#proto3_definition/types/clone'
import type { GetNewParams } from '#proto3_definition/types/get_new_params'
import type {
    AnyProto3Message,
    ReadOnlyAnyProto3Message,
} from '#proto3_definition/types/messages'
import type {
    Proto3ScalarType,
    ReadOnlyProto3ScalarType,
} from '#proto3_definition/types/scalars'
import type { Proto3TypePrefixes } from '#proto3_definition/types/type_prefixes'
import type {
    Proto3ImportedType,
    ReadOnlyProto3ImportedType,
} from '#proto3_definition/types/types'
import type { WithInternalName } from '#proto3_definition/types/with_internal_name'
import { match } from 'ts-pattern'

export type Proto3RepeatedInnerType =
    | AnyProto3Message
    | Proto3ImportedType
    | Proto3ScalarType
export type ReadOnlyProto3RepeatedInnerType = ReadOnly<Proto3RepeatedInnerType>

export type Proto3RepeatedJsType = 'array' | 'set'

export type Proto3MapValueType = AnyProto3Message | Proto3ImportedType | Proto3ScalarType
export type ReadOnlyProto3MapValueType = ReadOnly<Proto3MapValueType>

type Proto3DynamicSizeTypes = {
    MAP: {
        clone(params: CloneParams<Proto3MapType>): ReadOnlyProto3MapType
        propagateTypePrefix(typePrefixes: Proto3TypePrefixes): ReadOnlyProto3MapType
        getDeepMessages(): readonly ReadOnlyAnyProto3Message[]
        getDeepImportedTypes(): readonly ReadOnlyProto3ImportedType[]
        getDeepImportedTypesWithoutExtensions(): readonly ReadOnlyProto3ImportedType[]
        key: ReadOnlyProto3ScalarType
        value: ReadOnlyProto3MapValueType
    }
    REPEATED: {
        clone(params: CloneParams<Proto3RepeatedType>): ReadOnlyProto3RepeatedType
        propagateTypePrefix(typePrefixes: Proto3TypePrefixes): ReadOnlyProto3RepeatedType
        getDeepMessages(): readonly ReadOnlyAnyProto3Message[]
        getDeepImportedTypes(): readonly ReadOnlyProto3ImportedType[]
        getDeepImportedTypesWithoutExtensions(): readonly ReadOnlyProto3ImportedType[]
        inner: ReadOnlyProto3RepeatedInnerType
        jsType: Proto3RepeatedJsType
    }
}

export type Proto3DynamicSizeType = {
    [TKey in keyof Proto3DynamicSizeTypes]: WithInternalName<Proto3DynamicSizeTypes, TKey>
}[keyof Proto3DynamicSizeTypes]
export type ReadOnlyProto3DynamicSizeType = ReadOnly<Proto3DynamicSizeType>

export type Proto3MapType = Extract<Proto3DynamicSizeType, { internalName: 'map' }>
export type ReadOnlyProto3MapType = ReadOnly<Proto3MapType>

export const Proto3MapType = {
    new: function (params: GetNewParams<Proto3MapType>): ReadOnlyProto3MapType {
        return {
            internalName: 'map',
            clone(
                this: ReadOnlyProto3MapType,
                params: PurgeUndefinedValues<CloneParams<Proto3MapType>>
            ): ReadOnlyProto3MapType {
                return {
                    ...this,
                    ...params,
                }
            },
            propagateTypePrefix(
                this: ReadOnlyProto3MapType,
                typePrefixes: Proto3TypePrefixes
            ): ReadOnlyProto3MapType {
                const newValue = match(this.value)
                    .with(
                        { internalName: 'message' },
                        { internalName: 'enum' },
                        (type) => {
                            return type.addPrefix(typePrefixes)
                        }
                    )
                    .otherwise((type) => type)

                return this.clone({
                    value: newValue,
                })
            },
            getDeepMessages() {
                return this.value.getDeepMessages()
            },
            getDeepImportedTypes() {
                return this.value.getDeepImportedTypes()
            },
            getDeepImportedTypesWithoutExtensions() {
                return this.value.getDeepImportedTypesWithoutExtensions()
            },
            ...params,
        }
    },
} as const

export type Proto3RepeatedType = Extract<
    Proto3DynamicSizeType,
    { internalName: 'repeated' }
>
export type ReadOnlyProto3RepeatedType = ReadOnly<Proto3RepeatedType>

export const Proto3RepeatedType = {
    new: function (params: GetNewParams<Proto3RepeatedType>): ReadOnlyProto3RepeatedType {
        return {
            internalName: 'repeated',
            clone(
                this: ReadOnlyProto3RepeatedType,
                params: PurgeUndefinedValues<CloneParams<Proto3RepeatedType>>
            ): ReadOnlyProto3RepeatedType {
                return {
                    ...this,
                    ...params,
                }
            },
            propagateTypePrefix(
                this: ReadOnlyProto3RepeatedType,
                typePrefixes: Proto3TypePrefixes
            ): ReadOnlyProto3RepeatedType {
                const newInner = match(this.inner)
                    .with(
                        { internalName: 'message' },
                        { internalName: 'enum' },
                        (type) => {
                            return type.addPrefix(typePrefixes)
                        }
                    )
                    .otherwise((type) => type)

                return this.clone({
                    inner: newInner,
                })
            },
            getDeepMessages() {
                return this.inner.getDeepMessages()
            },
            getDeepImportedTypes() {
                return this.inner.getDeepImportedTypes()
            },
            getDeepImportedTypesWithoutExtensions() {
                return this.inner.getDeepImportedTypesWithoutExtensions()
            },
            ...params,
        }
    },
} as const
