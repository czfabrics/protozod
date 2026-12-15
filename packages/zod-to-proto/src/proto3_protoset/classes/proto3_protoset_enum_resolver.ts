import {
    PROTO3_WRAPPED_ENUM_NAME,
    type ReadOnlyProto3Enum,
} from '#proto3_definition/types/messages'
import { getProtosetOptions } from '#proto3_protoset/helpers/get_protoset_options'
import type { Proto3ProtosetMessageDescriptor } from '#proto3_protoset/types/descriptor'

export class Proto3ProtosetEnumResolver {
    public resolveType(messageEnum: ReadOnlyProto3Enum): Proto3ProtosetMessageDescriptor {
        return {
            name: messageEnum.name,
            field: [],
            nested_type: [],
            enum_type: [
                {
                    name: PROTO3_WRAPPED_ENUM_NAME,
                    value: messageEnum.fields.map((field) => ({
                        name: field.key,
                        number: field.index,
                        options: getProtosetOptions(field.extensions),
                    })),
                    options: getProtosetOptions(messageEnum.extensions),
                },
            ],
            oneof_decl: [],
        }
    }
}
