import type {
    ReadOnlyProto3MessageField,
    ReadOnlyProto3MessageFieldType,
    ReadOnlyProto3MessageOneOfFieldSubField,
} from '#proto3_definition/types/fields'
import type { ReadOnlyProto3File } from '#proto3_definition/types/file'
import type { ReadOnlyProto3RpcFunction } from '#proto3_definition/types/functions'
import type {
    ReadOnlyAnyProto3Message,
    ReadOnlyProto3Enum,
    ReadOnlyProto3Message,
} from '#proto3_definition/types/messages'
import type { ReadOnlyProto3ImportedType } from '#proto3_definition/types/types'
import { getTypeReference } from '#proto3_runtime/helpers/get_type_reference'
import { getOptions } from './get_options'
import { pascalCase } from 'change-case'
import * as protobuf from 'protobufjs'
import { match } from 'ts-pattern'

type FieldDescriptor = Record<string, unknown>

const LABEL_OPTIONAL = 1
const LABEL_REPEATED = 3
const TYPE_MESSAGE = 11
const TYPE_ENUM = 14

const SCALAR_TYPES: Record<string, number> = {
    double: 1,
    float: 2,
    int64: 3,
    uint64: 4,
    int32: 5,
    fixed64: 6,
    fixed32: 7,
    bool: 8,
    string: 9,
    bytes: 12,
    uint32: 13,
    sfixed32: 15,
    sfixed64: 16,
    sint32: 17,
    sint64: 18,
}

const getUniqueMessages = function (
    messages: readonly ReadOnlyAnyProto3Message[]
): readonly ReadOnlyAnyProto3Message[] {
    return messages.reduceRight((accumulator, message) => {
        if (accumulator.some((accumulated) => accumulated.id === message.id)) {
            return accumulator
        }

        return [...accumulator, message]
    }, [] as ReadOnlyAnyProto3Message[])
}

const getUniqueImportPaths = function (
    importedTypes: readonly ReadOnlyProto3ImportedType[]
): string[] {
    return [...new Set(importedTypes.map((imported) => imported.importPath))]
}

export const getFileDescriptor = function (
    file: ReadOnlyProto3File,
    externalTypes: protobuf.Root
): Record<string, unknown> {
    const localPrefix = `.${file.packageName}`

    const getTypeFields = function (
        type: ReadOnlyProto3MessageFieldType
    ): Record<string, unknown> {
        return match(type)
            .returnType<Record<string, unknown>>()
            .with({ internalName: 'message' }, (message) => ({
                type: TYPE_MESSAGE,
                type_name: `${localPrefix}.${message.name}`,
            }))
            .with({ internalName: 'enum' }, (messageEnum) => ({
                type: TYPE_ENUM,
                type_name: `${localPrefix}.${messageEnum.name}`,
            }))
            .with({ internalName: 'imported_type' }, (imported) => ({
                type:
                    externalTypes.lookup(imported.typeReference) instanceof protobuf.Enum
                        ? TYPE_ENUM
                        : TYPE_MESSAGE,
                type_name: `.${imported.typeReference}`,
            }))
            .with({ internalName: 'repeated' }, (repeated) =>
                getTypeFields(repeated.getDeepInnerType())
            )
            .with({ internalName: 'map' }, (map) => getTypeFields(map.value))
            .otherwise((scalar) => ({ type: SCALAR_TYPES[getTypeReference(scalar)] }))
    }

    const getMessageDescriptor = function (
        message: ReadOnlyProto3Message
    ): Record<string, unknown> {
        const fields: FieldDescriptor[] = []
        const nestedTypes: Record<string, unknown>[] = []
        const oneofs: Record<string, unknown>[] = []
        const syntheticFields: FieldDescriptor[] = []

        const addField = function (
            field: ReadOnlyProto3MessageField | ReadOnlyProto3MessageOneOfFieldSubField,
            oneofIndex: number | undefined
        ) {
            const base = {
                name: field.key,
                number: field.index,
                options: getOptions(field.extensions),
            }

            if (field.type.internalName === 'map') {
                const entryName = `${pascalCase(field.key)}Entry`

                nestedTypes.push({
                    name: entryName,
                    field: [
                        {
                            name: 'key',
                            number: 1,
                            label: LABEL_OPTIONAL,
                            ...getTypeFields(field.type.key),
                        },
                        {
                            name: 'value',
                            number: 2,
                            label: LABEL_OPTIONAL,
                            ...getTypeFields(field.type.value),
                        },
                    ],
                    options: { map_entry: true },
                })

                fields.push({
                    ...base,
                    label: LABEL_REPEATED,
                    type: TYPE_MESSAGE,
                    type_name: `${localPrefix}.${message.name}.${entryName}`,
                })

                return
            }

            const descriptor: FieldDescriptor = {
                ...base,
                label:
                    field.type.internalName === 'repeated' ? LABEL_REPEATED : LABEL_OPTIONAL,
                ...getTypeFields(field.type),
                oneof_index: oneofIndex,
            }

            if (oneofIndex === undefined && field.optionalState === 'PRESENT') {
                descriptor.proto3_optional = true
                syntheticFields.push(descriptor)
            }

            fields.push(descriptor)
        }

        for (const field of message.fields) {
            if (field.internalName === 'message_one_of_field') {
                const oneofIndex = oneofs.length

                oneofs.push({ name: field.key, options: getOptions(field.extensions) })

                for (const subField of field.subFields) {
                    addField(subField, oneofIndex)
                }

                continue
            }

            addField(field, undefined)
        }

        syntheticFields.forEach((field, position) => {
            field.oneof_index = oneofs.length + position
        })

        return {
            name: message.name,
            field: fields,
            nested_type: nestedTypes,
            oneof_decl: [
                ...oneofs,
                ...syntheticFields.map((field) => ({ name: `_${String(field.name)}` })),
            ],
            options: getOptions(message.extensions),
        }
    }

    const getEnumDescriptor = function (
        messageEnum: ReadOnlyProto3Enum
    ): Record<string, unknown> {
        return {
            name: messageEnum.name,
            value: messageEnum.fields.map((field) => ({
                name: field.key,
                number: field.index,
                options: getOptions(field.extensions),
            })),
            options: getOptions(messageEnum.extensions),
        }
    }

    const getTypeName = function (type: ReadOnlyProto3RpcFunction['in']): string {
        return type.internalName === 'imported_type'
            ? `.${type.typeReference}`
            : `${localPrefix}.${type.name}`
    }

    const messages = getUniqueMessages(file.getDeepMessages())

    return {
        name: `${file.packageName.replaceAll('.', '/')}.proto`,
        package: file.packageName,
        syntax: 'proto3',
        dependency: getUniqueImportPaths(file.getDeepImportedTypes()),
        message_type: messages
            .filter((message) => message.internalName === 'message')
            .map((message) => getMessageDescriptor(message)),
        enum_type: messages
            .filter((message) => message.internalName === 'enum')
            .map((messageEnum) => getEnumDescriptor(messageEnum)),
        service: file.services.map((service) => ({
            name: service.name,
            method: service.functions.map((rpcFunction) => ({
                name: rpcFunction.name,
                input_type: getTypeName(rpcFunction.in),
                output_type: getTypeName(rpcFunction.out),
                client_streaming: rpcFunction.inStream,
                server_streaming: rpcFunction.outStream,
                options: getOptions(rpcFunction.extensions),
            })),
            options: getOptions(service.extensions),
        })),
        options: getOptions(file.extensions),
    }
}
