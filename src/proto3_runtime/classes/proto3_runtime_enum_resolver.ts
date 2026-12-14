import {
    PROTO3_WRAPPED_ENUM_NAME,
    type ReadOnlyProto3Enum,
} from '#proto3_definition/types/messages'
import { pinProto3Edition } from '#proto3_runtime/helpers/pin_proto3_edition'
import * as protobuf from 'protobufjs'

export class Proto3RuntimeEnumResolver {
    public resolveType(messageEnum: ReadOnlyProto3Enum): protobuf.Type {
        const values: Record<string, number> = {}

        for (const field of messageEnum.fields) {
            values[field.key] = field.index
        }

        const wrapper = pinProto3Edition(new protobuf.Type(messageEnum.name))

        wrapper.add(pinProto3Edition(new protobuf.Enum(PROTO3_WRAPPED_ENUM_NAME, values)))

        return wrapper
    }
}
