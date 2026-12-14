import type {
    ReadOnlyProto3MessageField,
    ReadOnlyProto3MessageFieldType,
    ReadOnlyProto3MessageOneOfFieldSubField,
} from '#proto3_definition/types/fields'
import { getJsonName } from '#proto3_protoset/helpers/get_json_name'
import { getProtosetOptions } from '#proto3_protoset/helpers/get_protoset_options'
import type {
    Proto3ProtosetContext,
    Proto3ProtosetFieldDescriptor,
    Proto3ProtosetMessageDescriptor,
    Proto3ProtosetTypeDescriptor,
} from '#proto3_protoset/types/descriptor'
import { getTypeReference } from '#proto3_runtime/helpers/get_type_reference'
import { pascalCase } from 'change-case'
import * as protobuf from 'protobufjs'
import { match } from 'ts-pattern'

export class Proto3ProtosetFieldResolver {
    public constructor(private readonly context: Proto3ProtosetContext) {}

    private getDescriptorValue(enumName: 'Type' | 'Label', valueName: string): number {
        const fullName = `google.protobuf.FieldDescriptorProto.${enumName}`
        const value = this.context.externalRoot.lookupEnum(fullName).values[valueName]

        if (value === undefined) {
            throw new Error(`Cannot resolve "${valueName}" in "${fullName}"`)
        }

        return value
    }

    private getType(name: string): number {
        return this.getDescriptorValue('Type', `TYPE_${name.toUpperCase()}`)
    }

    private getLabel(name: 'optional' | 'repeated'): number {
        return this.getDescriptorValue('Label', `LABEL_${name.toUpperCase()}`)
    }

    public resolveTypeDescriptor(
        type: ReadOnlyProto3MessageFieldType
    ): Proto3ProtosetTypeDescriptor {
        return match(type)
            .returnType<Proto3ProtosetTypeDescriptor>()
            .with({ internalName: 'message' }, (message) => ({
                type: this.getType('message'),
                type_name: `.${this.context.packageName}.${message.name}`,
            }))
            .with({ internalName: 'enum' }, (messageEnum) => ({
                type: this.getType('enum'),
                type_name: `.${this.context.packageName}.${messageEnum.getTypeReference()}`,
            }))
            .with({ internalName: 'imported_type' }, (imported) => ({
                type:
                    this.context.externalRoot.lookup(imported.typeReference) instanceof
                    protobuf.Enum
                        ? this.getType('enum')
                        : this.getType('message'),
                type_name: `.${imported.typeReference}`,
            }))
            .with({ internalName: 'repeated' }, (repeated) =>
                this.resolveTypeDescriptor(repeated.getDeepInnerType())
            )
            .with({ internalName: 'map' }, (map) => this.resolveTypeDescriptor(map.value))
            .otherwise((scalar) => ({ type: this.getType(getTypeReference(scalar)) }))
    }

    public resolveType(
        field: ReadOnlyProto3MessageField | ReadOnlyProto3MessageOneOfFieldSubField,
        messageName: string,
        oneofIndex: number | undefined
    ): {
        field: Proto3ProtosetFieldDescriptor
        nestedType?: Proto3ProtosetMessageDescriptor
    } {
        const base = {
            name: field.key,
            number: field.index,
            json_name: getJsonName(field.key),
            options: getProtosetOptions(field.extensions),
        }

        if (field.type.internalName === 'map') {
            const entryName = `${pascalCase(field.key)}Entry`

            return {
                field: {
                    ...base,
                    label: this.getLabel('repeated'),
                    type: this.getType('message'),
                    type_name: `.${this.context.packageName}.${messageName}.${entryName}`,
                },
                nestedType: {
                    name: entryName,
                    field: [
                        {
                            name: 'key',
                            number: 1,
                            json_name: 'key',
                            label: this.getLabel('optional'),
                            ...this.resolveTypeDescriptor(field.type.key),
                        },
                        {
                            name: 'value',
                            number: 2,
                            json_name: 'value',
                            label: this.getLabel('optional'),
                            ...this.resolveTypeDescriptor(field.type.value),
                        },
                    ],
                    nested_type: [],
                    oneof_decl: [],
                    options: { map_entry: true },
                },
            }
        }

        const descriptor: Proto3ProtosetFieldDescriptor = {
            ...base,
            label:
                field.type.internalName === 'repeated'
                    ? this.getLabel('repeated')
                    : this.getLabel('optional'),
            ...this.resolveTypeDescriptor(field.type),
            oneof_index: oneofIndex,
        }

        if (oneofIndex === undefined && field.optionalState === 'PRESENT') {
            descriptor.proto3_optional = true
        }

        return { field: descriptor }
    }
}
