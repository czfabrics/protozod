import type { UnknownRecord } from '#core/types/unknown_record'
import type { ReadOnlyProto3DynamicSizeType } from '#proto3_definition/types/dynamic_size'
import type {
    ReadOnlyProto3MessageField,
    ReadOnlyProto3MessageFieldType,
    ReadOnlyProto3MessageOneOfFieldSubField,
} from '#proto3_definition/types/fields'
import { Proto3RuntimeBigIntField } from '#proto3_runtime/classes/proto3_runtime_bigint_field'
import { Proto3RuntimeBigIntMapField } from '#proto3_runtime/classes/proto3_runtime_bigint_map_field'
import { Proto3RuntimeBigIntSetField } from '#proto3_runtime/classes/proto3_runtime_bigint_set_field'
import { Proto3RuntimeScalarFieldResolver } from '#proto3_runtime/classes/proto3_runtime_scalar_field_resolver'
import { Proto3RuntimeSetField } from '#proto3_runtime/classes/proto3_runtime_set_field'
import { makeNotDynamicSizeError } from '#proto3_runtime/factories/make_not_dynamic_size_error'
import { getTypeReference } from '#proto3_runtime/helpers/get_type_reference'
import { isUnknownRecord } from '#proto3_runtime/helpers/is_unknown_record'
import { isSetField } from '#proto3_runtime/helpers/is_set_field'
import protobuf from 'protobufjs'
import { match } from 'ts-pattern'

const LONG_MAP_KEY_TYPES = ['int64', 'uint64', 'sint64', 'fixed64', 'sfixed64']
const UNSIGNED_LONG_MAP_KEY_TYPES = ['uint64', 'fixed64']

export class Proto3RuntimeDynamicSizeFieldResolver {
    private readonly scalarFieldResolver = new Proto3RuntimeScalarFieldResolver()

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

    private resolveProtoMap(field: protobuf.Field, value: UnknownRecord): UnknownRecord {
        const entries = Object.entries(value).map(([key, entryValue]) => [
            key,
            this.scalarFieldResolver.resolveProtoValue(field, entryValue),
        ])

        return Object.fromEntries(entries)
    }

    private resolveProtoList(
        field: protobuf.Field,
        value: readonly unknown[]
    ): unknown[] {
        return value.map((item) =>
            this.scalarFieldResolver.resolveProtoValue(field, item)
        )
    }

    public resolveProtoField(field: protobuf.Field, value: unknown): unknown {
        if (field.map) {
            if (!isUnknownRecord(value)) {
                throw new Error(
                    `Cannot encode the map field "${field.name}": expected an object`
                )
            }

            return this.resolveProtoMap(field, value)
        }

        if (field.repeated && isSetField(field)) {
            if (!(value instanceof Set)) {
                throw new Error(
                    `Cannot encode the repeated field "${field.name}": expected a Set`
                )
            }

            return this.resolveProtoList(field, [...value])
        }

        if (field.repeated) {
            if (!Array.isArray(value)) {
                throw new Error(
                    `Cannot encode the repeated field "${field.name}": expected an array`
                )
            }

            return this.resolveProtoList(field, value)
        }

        throw makeNotDynamicSizeError(field)
    }

    private resolveJsMapKey(field: protobuf.Field, key: string): string {
        if (
            !(field instanceof protobuf.MapField) ||
            !LONG_MAP_KEY_TYPES.includes(field.keyType)
        ) {
            return key
        }

        const isUnsigned = UNSIGNED_LONG_MAP_KEY_TYPES.includes(field.keyType)

        //// protobufjs stores a 64-bit map key as its 8-byte `util.longToHash` string
        return protobuf.util.LongBits.fromHash(key).toLong(isUnsigned).toString()
    }

    private resolveJsMap(field: protobuf.Field, value: UnknownRecord): UnknownRecord {
        const entries = Object.entries(value).map(([key, entryValue]) => [
            this.resolveJsMapKey(field, key),
            this.scalarFieldResolver.resolveJsValue(field, entryValue),
        ])

        return Object.fromEntries(entries)
    }

    private resolveJsList(field: protobuf.Field, value: readonly unknown[]): unknown[] {
        return value.map((item) => this.scalarFieldResolver.resolveJsValue(field, item))
    }

    public resolveJsField(field: protobuf.Field, value: unknown): unknown {
        if (field.map) {
            if (!isUnknownRecord(value)) {
                throw new Error(
                    `Cannot decode the map field "${field.name}": expected an object`
                )
            }

            return this.resolveJsMap(field, value)
        }

        if (field.repeated) {
            if (!Array.isArray(value)) {
                throw new Error(
                    `Cannot decode the repeated field "${field.name}": expected an array`
                )
            }

            const list = this.resolveJsList(field, value)

            return isSetField(field) ? new Set(list) : list
        }

        throw makeNotDynamicSizeError(field)
    }
}
