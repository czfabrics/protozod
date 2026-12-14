import { Proto3RuntimeBigIntSetField } from '#proto3_runtime/classes/proto3_runtime_bigint_set_field'
import { Proto3RuntimeSetField } from '#proto3_runtime/classes/proto3_runtime_set_field'
import type * as protobuf from 'protobufjs'

export const isSetField = function (field: protobuf.FieldBase): boolean {
    return (
        field instanceof Proto3RuntimeSetField ||
        field instanceof Proto3RuntimeBigIntSetField
    )
}
