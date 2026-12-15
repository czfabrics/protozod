import type { ReadOnlyProto3Message } from '#proto3_definition/types/messages'
import { Proto3ProtosetFieldResolver } from '#proto3_protoset/classes/proto3_protoset_field_resolver'
import { getProtosetOptions } from '#proto3_protoset/helpers/get_protoset_options'
import type {
    Proto3ProtosetContext,
    Proto3ProtosetFieldDescriptor,
    Proto3ProtosetMessageDescriptor,
} from '#proto3_protoset/types/descriptor'

export class Proto3ProtosetMessageResolver {
    private readonly fieldResolver: Proto3ProtosetFieldResolver

    public constructor(context: Proto3ProtosetContext) {
        this.fieldResolver = new Proto3ProtosetFieldResolver(context)
    }

    public resolveType(message: ReadOnlyProto3Message): Proto3ProtosetMessageDescriptor {
        const fields: Proto3ProtosetFieldDescriptor[] = []
        const nestedTypes: Proto3ProtosetMessageDescriptor[] = []
        const oneofs: Proto3ProtosetMessageDescriptor['oneof_decl'] = []

        const addField = (
            field: Parameters<Proto3ProtosetFieldResolver['resolveType']>[0],
            oneofIndex: number | undefined
        ) => {
            const resolved = this.fieldResolver.resolveType(
                field,
                message.name,
                oneofIndex
            )

            fields.push(resolved.field)

            if (resolved.nestedType !== undefined) {
                nestedTypes.push(resolved.nestedType)
            }
        }

        for (const field of message.fields) {
            if (field.internalName === 'message_one_of_field') {
                const oneofIndex = oneofs.length

                oneofs.push({
                    name: field.key,
                    options: getProtosetOptions(field.extensions),
                })

                for (const subField of field.subFields) {
                    addField(subField, oneofIndex)
                }

                continue
            }

            addField(field, undefined)
        }

        const syntheticFields = fields.filter((field) => field.proto3_optional === true)

        //// protoc places the synthetic oneof of a proto3 optional field after every real one
        syntheticFields.forEach((field, position) => {
            field.oneof_index = oneofs.length + position
        })

        return {
            name: message.name,
            field: fields,
            nested_type: nestedTypes,
            oneof_decl: [
                ...oneofs,
                ...syntheticFields.map((field) => ({ name: `_${field.name}` })),
            ],
            options: getProtosetOptions(message.extensions),
        }
    }
}
