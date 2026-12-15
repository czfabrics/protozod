import { Proto3RuntimeBigIntField } from '#proto3_runtime/classes/proto3_runtime_bigint_field'
import { Proto3RuntimeBigIntMapField } from '#proto3_runtime/classes/proto3_runtime_bigint_map_field'
import type * as protobuf from 'protobufjs'

export const isBigIntField = function (field: protobuf.FieldBase): boolean {
    return (
        field instanceof Proto3RuntimeBigIntField ||
        field instanceof Proto3RuntimeBigIntMapField
    )
}
