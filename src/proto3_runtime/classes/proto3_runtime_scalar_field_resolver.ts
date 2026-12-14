import type {
    ReadOnlyProto3MessageField,
    ReadOnlyProto3MessageOneOfFieldSubField,
} from '#proto3_definition/types/fields'
import { Proto3RuntimeBigIntField } from '#proto3_runtime/classes/proto3_runtime_bigint_field'
import { getTypeReference } from '#proto3_runtime/helpers/get_type_reference'
import { isBigIntField } from '#proto3_runtime/helpers/is_bigint_field'
import { isOptionalField } from '#proto3_runtime/helpers/is_optional_field'
import type { Proto3RuntimeLongValue } from '#proto3_runtime/types/codec'
import * as protobuf from 'protobufjs'
const LONG_FIELD_TYPES = ['int64', 'uint64', 'sint64', 'fixed64', 'sfixed64'] as const

export class Proto3RuntimeScalarFieldResolver {
    public resolveType(
        field: ReadOnlyProto3MessageField | ReadOnlyProto3MessageOneOfFieldSubField
    ): protobuf.Field {
        const typeReference = getTypeReference(field.type)
        const FieldClass =
            'jsType' in field.type && field.type.jsType === 'bigint'
                ? Proto3RuntimeBigIntField
                : protobuf.Field

        if (field.optionalState === 'PRESENT') {
            return new FieldClass(
                field.key,
                field.index,
                typeReference,
                undefined,
                undefined,
                { proto3_optional: true }
            )
        }

        return new FieldClass(field.key, field.index, typeReference)
    }

    public getAbsentValue(field: protobuf.Field): unknown {
        if (isOptionalField(field)) {
            return undefined
        }

        if (field.resolvedType instanceof protobuf.Enum) {
            return field.resolvedType.valuesById[0] ?? 0
        }

        if (field.resolvedType instanceof protobuf.Type) {
            return undefined
        }

        if (field.type === 'string') {
            return ''
        }

        if (field.type === 'bool') {
            return false
        }

        if (field.type === 'bytes') {
            return new Uint8Array()
        }

        if (isBigIntField(field)) {
            return 0n
        }

        return 0
    }

    private isLongField(field: protobuf.Field): boolean {
        return LONG_FIELD_TYPES.some((longType) => longType === field.type)
    }

    private isLongValue(value: unknown): value is Proto3RuntimeLongValue {
        return (
            typeof value === 'object' &&
            value !== null &&
            'toNumber' in value &&
            typeof value.toNumber === 'function'
        )
    }

    private resolveProtoEnumValue(
        field: protobuf.Field,
        enumType: protobuf.Enum,
        name: string
    ): number {
        const value = enumType.values[name]

        if (value === undefined) {
            const names = Object.keys(enumType.values).join(', ')

            throw new Error(
                `Cannot encode "${name}" for the enum field "${field.name}": expected one of [${names}]`
            )
        }

        return value
    }

    public resolveProtoValue(field: protobuf.Field, value: unknown): unknown {
        if (field.resolvedType instanceof protobuf.Enum && typeof value === 'string') {
            return this.resolveProtoEnumValue(field, field.resolvedType, value)
        }

        if (typeof value === 'bigint') {
            return value.toString()
        }

        return value
    }

    private resolveJsEnumValue(
        field: protobuf.Field,
        enumType: protobuf.Enum,
        value: number
    ): string {
        const name = enumType.valuesById[value]

        if (name === undefined) {
            const ids = Object.keys(enumType.valuesById).join(', ')

            throw new Error(
                `Cannot decode ${value} for the enum field "${field.name}": expected one of [${ids}]`
            )
        }

        return name
    }

    private resolveJsLongValue(
        field: protobuf.Field,
        value: Proto3RuntimeLongValue
    ): number | bigint {
        if (isBigIntField(field)) {
            return BigInt(value.toString())
        }

        const number = value.toNumber()

        if (!Number.isSafeInteger(number)) {
            throw new Error(
                `Cannot decode ${value.toString()} for the field "${field.name}": it is outside the safe integer range`
            )
        }

        return number
    }

    public resolveJsValue(field: protobuf.Field, value: unknown): unknown {
        if (field.resolvedType instanceof protobuf.Enum) {
            if (typeof value !== 'number') {
                return value
            }

            return this.resolveJsEnumValue(field, field.resolvedType, value)
        }

        if (!this.isLongField(field)) {
            return value
        }

        if (this.isLongValue(value)) {
            return this.resolveJsLongValue(field, value)
        }

        return value
    }
}
