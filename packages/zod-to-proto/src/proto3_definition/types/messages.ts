import { getRandomId } from '#core/helpers/get_random_id'
import type { PurgeUndefinedValues } from '#core/types/purge_undefined_values'
import type { ReadOnly } from '#core/types/read_only'
import type { CloneParams, DuplicateParams } from '#proto3_definition/types/clone'
import type {
    Proto3Extension,
    ReadOnlyProto3Extension,
} from '#proto3_definition/types/extension'
import type {
    Proto3EnumField,
    ReadOnlyAnyProto3MessageField,
    ReadOnlyProto3EnumField,
    ReadOnlyProto3MessageOneOfFieldSubField,
} from '#proto3_definition/types/fields'
import type { GetNewParams } from '#proto3_definition/types/get_new_params'
import type { Proto3TypePrefixes } from '#proto3_definition/types/type_prefixes'
import type {
    Proto3ImportedType,
    ReadOnlyProto3ImportedType,
} from '#proto3_definition/types/types'
import { pascalCase } from 'change-case'

export type Proto3Message = {
    id: string
    internalName: 'message'
    clone(params: CloneParams<Proto3Message>): ReadOnlyProto3Message
    duplicate(params: DuplicateParams<Proto3Message>): ReadOnlyProto3Message
    addPrefix(typePrefixes: Proto3TypePrefixes): ReadOnlyProto3Message
    computeNewIndexForFields(
        fields: readonly ReadOnlyAnyProto3MessageField[]
    ): readonly ReadOnlyAnyProto3MessageField[]
    getDeepMessages(): readonly ReadOnlyAnyProto3Message[]
    getDeepImportedTypes(): readonly ReadOnlyProto3ImportedType[]
    getDeepImportedTypesWithoutExtensions(): readonly ReadOnlyProto3ImportedType[]
    getNextIndex(): number
    /**
     * @example 'User'
     */
    name: string
    fields: readonly ReadOnlyAnyProto3MessageField[]
    extensions: readonly ReadOnlyProto3Extension[]
    comments: readonly string[]
}
export type ReadOnlyProto3Message = ReadOnly<Proto3Message>

export const Proto3Message = {
    new: function (params: GetNewParams<Proto3Message>): ReadOnlyProto3Message {
        return {
            id: getRandomId(),
            internalName: 'message',
            clone(
                this: ReadOnlyProto3Message,
                params: PurgeUndefinedValues<CloneParams<Proto3Message>>
            ): ReadOnlyProto3Message {
                if (params?.fields !== undefined) {
                    const newFields = this.computeNewIndexForFields(params?.fields)

                    return {
                        ...this,
                        ...params,
                        id: params?.id ?? getRandomId(),
                        fields: newFields,
                    }
                }

                return {
                    ...this,
                    ...params,
                    id: params?.id ?? getRandomId(),
                }
            },
            duplicate(
                this: ReadOnlyProto3Message,
                params: PurgeUndefinedValues<DuplicateParams<Proto3Message>>
            ): ReadOnlyProto3Message {
                if (params?.fields !== undefined) {
                    const newFields = this.computeNewIndexForFields(params?.fields)

                    return {
                        ...this,
                        ...params,
                        id: this.id,
                        fields: newFields,
                    }
                }

                return {
                    ...this,
                    ...params,
                    id: this.id,
                }
            },
            addPrefix(
                this: ReadOnlyProto3Message,
                typePrefixes: Proto3TypePrefixes
            ): ReadOnlyProto3Message {
                const fields = this.fields.map((field) =>
                    field.propagateTypePrefix(typePrefixes)
                )

                const finalName = pascalCase(
                    [...(typePrefixes.get(this.id) ?? []), this.name].join('_')
                )

                return {
                    ...this,
                    name: finalName,
                    fields: fields,
                }
            },
            computeNewIndexForFields(
                fields: readonly ReadOnlyAnyProto3MessageField[]
            ): readonly ReadOnlyAnyProto3MessageField[] {
                const newFields: ReadOnlyAnyProto3MessageField[] = []

                let currentIndex = 1

                for (const field of fields) {
                    if (field.internalName === 'message_field') {
                        const newField = field.clone({
                            index: currentIndex,
                        })

                        newFields.push(newField)

                        currentIndex++
                    } else {
                        const newSubFields: ReadOnlyProto3MessageOneOfFieldSubField[] = []

                        for (const subField of field.subFields) {
                            const newSubField = subField.clone({
                                index: currentIndex,
                            })

                            newSubFields.push(newSubField)

                            currentIndex++
                        }

                        const newField = field.clone({
                            subFields: newSubFields,
                        })

                        newFields.push(newField)
                    }
                }

                return newFields
            },
            getDeepMessages() {
                const deepMessages = this.fields
                    .map((field) => field.getDeepMessages())
                    .flat()

                return [this, ...deepMessages]
            },
            getDeepImportedTypes() {
                return this.fields.map((field) => field.getDeepImportedTypes()).flat()
            },
            getDeepImportedTypesWithoutExtensions() {
                return this.fields
                    .map((field) => field.getDeepImportedTypesWithoutExtensions())
                    .flat()
            },
            getNextIndex() {
                const normalFieldsCount = this.fields.filter(
                    (field) => field.internalName === 'message_field'
                ).length

                const oneOfFieldsCounts = this.fields
                    .filter((field) => field.internalName === 'message_one_of_field')
                    .map((field) => field.subFields.length)

                const counts = [normalFieldsCount, oneOfFieldsCounts].flat()
                const fieldsCount = counts.reduce(
                    (accumulator, currentValue) => accumulator + currentValue,
                    0
                )

                return fieldsCount + 1
            },
            ...params,
        }
    },
} as const

export const PROTO3_WRAPPED_ENUM_NAME = 'Value'

export type Proto3Enum = {
    id: string
    internalName: 'enum'
    clone(params: CloneParams<Proto3Enum>): ReadOnlyProto3Enum
    duplicate(params: DuplicateParams<Proto3Enum>): ReadOnlyProto3Enum
    addPrefix(typePrefixes: Proto3TypePrefixes): ReadOnlyProto3Enum
    computeNewIndexForFields(
        fields: readonly ReadOnlyProto3EnumField[]
    ): readonly ReadOnlyProto3EnumField[]
    getDeepMessages(): readonly AnyProto3Message[]
    getDeepImportedTypes(): readonly Proto3ImportedType[]
    getDeepImportedTypesWithoutExtensions(): readonly Proto3ImportedType[]
    getTypeReference(): string
    name: string
    fields: readonly Proto3EnumField[]
    extensions: readonly Proto3Extension[]
    comments: readonly string[]
}
export type ReadOnlyProto3Enum = ReadOnly<Proto3Enum>

export const Proto3Enum = {
    new: function (params: GetNewParams<Proto3Enum>): ReadOnlyProto3Enum {
        return {
            id: getRandomId(),
            internalName: 'enum',
            clone(
                this: ReadOnlyProto3Enum,
                params: PurgeUndefinedValues<CloneParams<Proto3Enum>>
            ): ReadOnlyProto3Enum {
                if (params?.fields !== undefined) {
                    const newFields = this.computeNewIndexForFields(params?.fields)

                    return {
                        ...this,
                        ...params,
                        id: params?.id ?? getRandomId(),
                        fields: newFields,
                    }
                }

                return {
                    ...this,
                    ...params,
                    id: params?.id ?? getRandomId(),
                }
            },
            duplicate(
                this: ReadOnlyProto3Enum,
                params: PurgeUndefinedValues<DuplicateParams<Proto3Enum>>
            ): ReadOnlyProto3Enum {
                if (params?.fields !== undefined) {
                    const newFields = this.computeNewIndexForFields(params?.fields)

                    return {
                        ...this,
                        ...params,
                        id: this.id,
                        fields: newFields,
                    }
                }

                return {
                    ...this,
                    ...params,
                    id: this.id,
                }
            },
            addPrefix(
                this: ReadOnlyProto3Enum,
                typePrefixes: Proto3TypePrefixes
            ): ReadOnlyProto3Enum {
                const finalName = pascalCase(
                    [...(typePrefixes.get(this.id) ?? []), this.name].join('_')
                )

                return {
                    ...this,
                    name: finalName,
                }
            },
            computeNewIndexForFields(
                fields: readonly ReadOnlyProto3EnumField[]
            ): readonly ReadOnlyProto3EnumField[] {
                const newFields: ReadOnlyProto3EnumField[] = []

                let currentIndex = 0

                for (const field of fields) {
                    const newField = field.clone({
                        index: currentIndex,
                    })

                    newFields.push(newField)

                    currentIndex++
                }

                return newFields
            },
            getDeepMessages() {
                return [this]
            },
            getDeepImportedTypes() {
                return []
            },
            getDeepImportedTypesWithoutExtensions() {
                return []
            },
            getTypeReference(this: ReadOnlyProto3Enum): string {
                return `${this.name}.${PROTO3_WRAPPED_ENUM_NAME}`
            },
            ...params,
        }
    },
} as const

export type AnyProto3Message = Proto3Message | Proto3Enum
export type ReadOnlyAnyProto3Message = ReadOnly<AnyProto3Message>
