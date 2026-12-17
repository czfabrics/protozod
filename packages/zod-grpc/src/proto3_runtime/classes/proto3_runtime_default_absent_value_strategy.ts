import { isBigIntField } from '#proto3_runtime/helpers/is_bigint_field'
import { isOptionalField } from '#proto3_runtime/helpers/is_optional_field'
import { isSetField } from '#proto3_runtime/helpers/is_set_field'
import type {
    Proto3RuntimeAbsentValues,
    Proto3RuntimeAbsentValueStrategy,
} from '#proto3_runtime/types/absent_value'
import protobuf from 'protobufjs'

export const PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES: Proto3RuntimeAbsentValues = {
    optional: undefined,
    message: undefined,
    string: '',
    bool: false,
    bytes: new Uint8Array(),
    number: 0,
    bigint: 0n,
    repeated: [],
    set: new Set(),
    map: {},
}

export class Proto3RuntimeDefaultAbsentValueStrategy implements Proto3RuntimeAbsentValueStrategy {
    public constructor(
        private readonly values: Proto3RuntimeAbsentValues = PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES
    ) {}

    private clone(value: unknown): unknown {
        if (typeof value !== 'object' || value === null) {
            return value
        }

        //// `structuredClone` would turn a `Buffer` into a plain `Uint8Array`
        if (value instanceof Uint8Array) {
            const ArrayClass = value.constructor as typeof Uint8Array

            return ArrayClass.from(value)
        }

        return structuredClone(value)
    }

    private getValue(field: protobuf.Field): unknown {
        if (field.map) {
            return this.values.map
        }

        if (field.repeated) {
            return isSetField(field) ? this.values.set : this.values.repeated
        }

        if (isOptionalField(field)) {
            return this.values.optional
        }

        if (field.resolvedType instanceof protobuf.Enum) {
            return field.resolvedType.valuesById[0] ?? 0
        }

        if (field.resolvedType instanceof protobuf.Type) {
            return this.values.message
        }

        if (field.type === 'string') {
            return this.values.string
        }

        if (field.type === 'bool') {
            return this.values.bool
        }

        if (field.type === 'bytes') {
            return this.values.bytes
        }

        if (isBigIntField(field)) {
            return this.values.bigint
        }

        return this.values.number
    }

    public getAbsentValue(field: protobuf.Field): unknown {
        return this.clone(this.getValue(field))
    }
}
