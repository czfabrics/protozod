import { Proto3RuntimeBigIntField } from '#proto3_runtime/classes/proto3_runtime_bigint_field'
import { Proto3RuntimeBigIntMapField } from '#proto3_runtime/classes/proto3_runtime_bigint_map_field'
import { Proto3RuntimeBigIntSetField } from '#proto3_runtime/classes/proto3_runtime_bigint_set_field'
import { Proto3RuntimeSetField } from '#proto3_runtime/classes/proto3_runtime_set_field'
import { getTypeReference } from '#proto3_runtime/helpers/get_type_reference'
import type {
    ReadOnlyProto3DynamicSizeType,
    ReadOnlyProto3MessageField,
    ReadOnlyProto3MessageFieldType,
    ReadOnlyProto3MessageOneOfFieldSubField,
} from '@czfabrics/zod-to-proto'
import protobuf from 'protobufjs'
import { match } from 'ts-pattern'

export class Proto3RuntimeDynamicSizeFieldResolver {
    private isBigIntType(type: ReadOnlyProto3MessageFieldType): boolean {
        return 'jsType' in type && type.jsType === 'bigint'
    }

    public resolveType(
        field: ReadOnlyProto3MessageField | ReadOnlyProto3MessageOneOfFieldSubField,
        type: ReadOnlyProto3DynamicSizeType
    ): protobuf.Field | protobuf.MapField {
        return match(type)
            .returnType<protobuf.Field | protobuf.MapField>()
            .with({ internalName: 'map' }, (map) => {
                const MapFieldClass = this.isBigIntType(map.value)
                    ? Proto3RuntimeBigIntMapField
                    : protobuf.MapField

                return new MapFieldClass(
                    field.key,
                    field.index,
                    getTypeReference(map.key),
                    getTypeReference(map.value)
                )
            })
            .with({ internalName: 'repeated' }, (repeated) => {
                const isSet = repeated.jsType === 'set'
                const FieldClass = this.isBigIntType(repeated.inner)
                    ? isSet
                        ? Proto3RuntimeBigIntSetField
                        : Proto3RuntimeBigIntField
                    : isSet
                      ? Proto3RuntimeSetField
                      : protobuf.Field

                return new FieldClass(
                    field.key,
                    field.index,
                    getTypeReference(repeated.inner),
                    'repeated'
                )
            })
            .exhaustive()
    }
}
