import { Proto3RuntimeScalarFieldResolver } from '#proto3_runtime/classes/proto3_runtime_scalar_field_resolver'
import { isBigIntField } from '#proto3_runtime/helpers/is_bigint_field'
import { isOptionalField } from '#proto3_runtime/helpers/is_optional_field'
import { isSetField } from '#proto3_runtime/helpers/is_set_field'
import { isUnknownRecord } from '#proto3_runtime/helpers/is_unknown_record'
import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import type {
    Proto3RuntimeDecodeFields,
    Proto3RuntimeEncodeFields,
    Proto3RuntimeFieldPlan,
    Proto3RuntimeOneOfPlan,
    Proto3RuntimeOneOfValue,
    Proto3RuntimeRead,
    Proto3RuntimeWrite,
} from '#proto3_runtime/types/codec'
import type { UnknownRecord } from '@czfabrics/zod-to-proto'
import { camelCase, snakeCase } from 'change-case'
import protobuf from 'protobufjs'

const READERS: Record<string, Proto3RuntimeRead> = {
    double: (reader) => reader.double(),
    float: (reader) => reader.float(),
    int32: (reader) => reader.int32(),
    uint32: (reader) => reader.uint32(),
    sint32: (reader) => reader.sint32(),
    fixed32: (reader) => reader.fixed32(),
    sfixed32: (reader) => reader.sfixed32(),
    int64: (reader) => reader.int64(),
    uint64: (reader) => reader.uint64(),
    sint64: (reader) => reader.sint64(),
    fixed64: (reader) => reader.fixed64(),
    sfixed64: (reader) => reader.sfixed64(),
    bool: (reader) => reader.bool(),
    string: (reader) => reader.string(),
    bytes: (reader) => reader.bytes(),
}

const WRITERS: Record<string, Proto3RuntimeWrite> = {
    double: (writer, value) => writer.double(value),
    float: (writer, value) => writer.float(value),
    int32: (writer, value) => writer.int32(value),
    uint32: (writer, value) => writer.uint32(value),
    sint32: (writer, value) => writer.sint32(value),
    fixed32: (writer, value) => writer.fixed32(value),
    sfixed32: (writer, value) => writer.sfixed32(value),
    int64: (writer, value) => writer.int64(value),
    uint64: (writer, value) => writer.uint64(value),
    sint64: (writer, value) => writer.sint64(value),
    fixed64: (writer, value) => writer.fixed64(value),
    sfixed64: (writer, value) => writer.sfixed64(value),
    bool: (writer, value) => writer.bool(value),
    string: (writer, value) => writer.string(value),
    bytes: (writer, value) => writer.bytes(value),
}

const BASIC_WIRE_TYPES: Readonly<Record<string, number | undefined>> =
    protobuf.types.basic

const PACKED_WIRE_TYPES: Readonly<Record<string, number | undefined>> =
    protobuf.types.packed

const DEFAULT_VALUES: Readonly<Record<string, unknown>> = protobuf.types.defaults

const EMPTY_BYTES = new Uint8Array()

const LONG_TYPES = new Set(['int64', 'uint64', 'sint64', 'fixed64', 'sfixed64'])

const VARINT_LONG_TYPES = new Set(['int64', 'uint64', 'sint64'])

//// a varint of up to 4 bytes holds less than 2^28, which `uint32` reads exactly
const SHORT_VARINT_SIZE = 4

const LENGTH_DELIMITED = 2

const EMPTY_RECORD: UnknownRecord = {}

const NO_ONEOF_VALUES: readonly (Proto3RuntimeOneOfValue | undefined)[] = []

export class Proto3RuntimeMessageCodec {
    private readonly scalarFieldResolver = new Proto3RuntimeScalarFieldResolver()
    private readonly encodePlans: readonly Proto3RuntimeFieldPlan[]
    private readonly oneofs: readonly Proto3RuntimeOneOfPlan[]
    private readonly slotKeys: readonly string[]
    private readonly slotFields: readonly (protobuf.Field | undefined)[]
    private readonly setSlots: readonly boolean[]
    private readonly encodeFields: Proto3RuntimeEncodeFields
    private readonly decodeFields: Proto3RuntimeDecodeFields

    public constructor(
        type: protobuf.Type,
        private readonly absentValueStrategy: Proto3RuntimeAbsentValueStrategy
    ) {
        const oneofsArray = type.oneofsArray
        const slotKeys: string[] = oneofsArray.map((oneof) => camelCase(oneof.name))
        const slotFields: (protobuf.Field | undefined)[] = oneofsArray.map(
            () => undefined
        )
        const setSlots: boolean[] = oneofsArray.map(() => false)
        const plans: Proto3RuntimeFieldPlan[] = []

        for (const field of type.fieldsArray) {
            field.resolve()

            const oneofIndex =
                field.partOf === null ? -1 : oneofsArray.indexOf(field.partOf)
            let slot = oneofIndex

            if (oneofIndex === -1) {
                slot = slotKeys.length
                slotKeys.push(camelCase(field.name))
                slotFields.push(field)
                setSlots.push(field.repeated && isSetField(field))
            }

            const plan = this.resolvePlan(field, slot, oneofIndex)

            plans.push(plan)
        }

        this.encodePlans = [...plans].sort(
            (left, right) => left.field.id - right.field.id
        )
        this.oneofs = oneofsArray.map((_, index) => ({
            key: slotKeys[index]!,
            members: plans.filter((plan) => plan.oneofIndex === index),
            membersByCase: new Map(),
        }))
        this.slotKeys = slotKeys
        this.slotFields = slotFields
        this.setSlots = setSlots
        this.encodeFields = this.compileEncodeFields()
        this.decodeFields = this.compileDecodeFields(plans)
    }

    private readNothing(): undefined {
        return undefined
    }

    private writeNothing(writer: protobuf.Writer): protobuf.Writer {
        return writer
    }

    private writeBoolKey(writer: protobuf.Writer, key: string): protobuf.Writer {
        return writer.bool(key === 'true')
    }

    private convertBigInt(value: unknown): unknown {
        return typeof value === 'bigint' ? value.toString() : value
    }

    private readLongNumber(
        reader: protobuf.Reader,
        isZigZag: boolean,
        read: Proto3RuntimeRead,
        toJs: (value: unknown) => unknown
    ): unknown {
        const last = Math.min(reader.pos + SHORT_VARINT_SIZE, reader.len)

        for (let position = reader.pos; position < last; position++) {
            if (reader.buf[position]! < 128) {
                const value = reader.uint32()

                return isZigZag ? (value >>> 1) ^ -(value & 1) : value
            }
        }

        return toJs(read(reader))
    }

    private resolvePlan(
        field: protobuf.Field,
        slot: number,
        oneofIndex: number
    ): Proto3RuntimeFieldPlan {
        const isEnum = field.resolvedType instanceof protobuf.Enum
        const messageType =
            field.resolvedType instanceof protobuf.Type ? field.resolvedType : undefined
        const type = isEnum ? 'int32' : field.type
        const wireType = messageType ? LENGTH_DELIMITED : BASIC_WIRE_TYPES[type]!
        const isLong = LONG_TYPES.has(field.type)
        const isMap = field.map
        const keyType = field instanceof protobuf.MapField ? field.keyType : 'string'
        const isConverted = isEnum || isLong
        const isPackable = PACKED_WIRE_TYPES[type] !== undefined
        const scalarFieldResolver = this.scalarFieldResolver
        const toJs = isConverted
            ? (value: unknown) => scalarFieldResolver.resolveJsValue(field, value)
            : undefined
        const readsLongNumber = VARINT_LONG_TYPES.has(type) && !isBigIntField(field)
        let read = messageType ? this.readNothing : READERS[type]!

        if (readsLongNumber) {
            const readLong = read

            read = (reader) =>
                this.readLongNumber(reader, type === 'sint64', readLong, toJs!)
        }

        return {
            field,
            slot,
            oneofIndex,
            caseName: camelCase(field.name),
            tag: ((field.id << 3) | wireType) >>> 0,
            delimitedTag: ((field.id << 3) | LENGTH_DELIMITED) >>> 0,
            isMap,
            isRepeated: field.repeated,
            isSet: isSetField(field),
            isPacked: field.repeated && field.packed && isPackable,
            isPackable,
            isLong,
            omitsDefault:
                !field.repeated &&
                !isMap &&
                field.partOf === null &&
                !isOptionalField(field) &&
                messageType === undefined,
            messageType,
            scalarType: type,
            read,
            write: messageType ? this.writeNothing : WRITERS[type]!,
            toJs: readsLongNumber ? undefined : toJs,
            toProto: isConverted
                ? (value) => scalarFieldResolver.resolveProtoValue(field, value)
                : this.convertBigInt,
            keyTag: (8 | BASIC_WIRE_TYPES[keyType]!) >>> 0,
            valueTag: (16 | wireType) >>> 0,
            isLongKey: LONG_TYPES.has(keyType),
            readKey: READERS[keyType]!,
            writeKey: keyType === 'bool' ? this.writeBoolKey : WRITERS[keyType]!,
            keyDefault: DEFAULT_VALUES[keyType],
            valueDefault: messageType
                ? null
                : type === 'bytes'
                  ? EMPTY_BYTES
                  : isLong && isBigIntField(field)
                    ? 0n
                    : DEFAULT_VALUES[type],
        }
    }

    private getOneOfMember(
        oneof: Proto3RuntimeOneOfPlan,
        caseName: string
    ): Proto3RuntimeFieldPlan | null {
        let member = oneof.membersByCase.get(caseName)

        if (member === undefined) {
            const memberName = snakeCase(caseName)

            member = oneof.members.find((plan) => plan.field.name === memberName)

            if (member === undefined) {
                return null
            }

            oneof.membersByCase.set(caseName, member)
        }

        return member
    }

    private resolveOneOfValues(
        source: UnknownRecord
    ): (Proto3RuntimeOneOfValue | undefined)[] {
        return this.oneofs.map((oneof) => {
            const branch = source[oneof.key]

            if (!isUnknownRecord(branch) || typeof branch['$case'] !== 'string') {
                return undefined
            }

            const plan = this.getOneOfMember(oneof, branch['$case'])

            return plan === null ? undefined : { plan, value: branch['value'] }
        })
    }

    private writeSingle(
        writer: protobuf.Writer,
        plan: Proto3RuntimeFieldPlan,
        value: unknown
    ): void {
        const protoValue = plan.toProto(value)

        if (plan.messageType) {
            plan.messageType
                .encode(protoValue as object, writer.uint32(plan.tag).fork())
                .ldelim()

            return
        }

        plan.write(writer.uint32(plan.tag), protoValue)
    }

    private getList(plan: Proto3RuntimeFieldPlan, value: unknown): readonly unknown[] {
        if (plan.isSet) {
            if (!(value instanceof Set)) {
                throw new Error(
                    `Cannot encode the repeated field "${plan.field.name}": expected a Set`
                )
            }

            return [...value]
        }

        if (!Array.isArray(value)) {
            throw new Error(
                `Cannot encode the repeated field "${plan.field.name}": expected an array`
            )
        }

        return value
    }

    private writeMap(
        writer: protobuf.Writer,
        plan: Proto3RuntimeFieldPlan,
        value: unknown
    ): void {
        if (!isUnknownRecord(value)) {
            throw new Error(
                `Cannot encode the map field "${plan.field.name}": expected an object`
            )
        }

        for (const key of Object.keys(value)) {
            const entry = plan.toProto(value[key])

            plan.writeKey(
                writer.uint32(plan.delimitedTag).fork().uint32(plan.keyTag),
                key
            )

            if (plan.messageType) {
                plan.messageType
                    .encode(entry as object, writer.uint32(plan.valueTag).fork())
                    .ldelim()
            } else {
                plan.write(writer.uint32(plan.valueTag), entry)
            }

            writer.ldelim()
        }
    }

    private getConversion(
        plan: Proto3RuntimeFieldPlan,
        index: number,
        variable: string
    ): string {
        return plan.toProto === this.convertBigInt
            ? `if (typeof ${variable} === 'bigint') ${variable} = ${variable}.toString()`
            : `${variable} = plans[${index}].toProto(${variable})`
    }

    private getWrite(
        plan: Proto3RuntimeFieldPlan,
        index: number,
        variable: string
    ): string {
        return plan.messageType
            ? `plans[${index}].messageType.encode(${variable}, writer.uint32(${plan.tag}).fork()).ldelim()`
            : `writer.uint32(${plan.tag}).${plan.scalarType}(${variable})`
    }

    private getDefaultCheck(plan: Proto3RuntimeFieldPlan): string {
        return plan.isLong
            ? `value === 0 || (typeof value !== 'number' && String(value) === '0')`
            : `value instanceof Uint8Array ? value.length === 0 : value === '' || value === false || (value === 0 && 1 / value > 0)`
    }

    private compileListEncode(plan: Proto3RuntimeFieldPlan, index: number): string[] {
        const loop = 'for (index = 0; index < list.length; index++)'
        const conversion = this.getConversion(plan, index, 'item')

        if (plan.isPacked) {
            return [
                `writer.uint32(${plan.delimitedTag}).fork()`,
                `${loop} { item = list[index]; ${conversion}; writer.${plan.scalarType}(item) }`,
                'writer.ldelim()',
            ]
        }

        return [
            `${loop} { item = list[index]; ${conversion}; ${this.getWrite(plan, index, 'item')} }`,
        ]
    }

    private compileEncodeFields(): Proto3RuntimeEncodeFields {
        const lines = ['let value, list, item, index']

        this.encodePlans.forEach((plan, index) => {
            if (plan.oneofIndex !== -1) {
                lines.push(
                    `value = oneofValues[${plan.oneofIndex}]`,
                    `if (value !== undefined && value.plan === plans[${index}] && value.value != null) writeSingle(writer, plans[${index}], value.value)`
                )

                return
            }

            lines.push(`value = source[${JSON.stringify(this.slotKeys[plan.slot])}]`)

            if (plan.isMap) {
                lines.push(`if (value != null) writeMap(writer, plans[${index}], value)`)
            } else if (plan.isRepeated) {
                lines.push(
                    'if (value != null) {',
                    `list = getList(plans[${index}], value)`,
                    'if (list.length > 0) {',
                    ...this.compileListEncode(plan, index),
                    '}',
                    '}'
                )
            } else {
                const write = this.getWrite(plan, index, 'value')

                lines.push(
                    'if (value != null) {',
                    this.getConversion(plan, index, 'value'),
                    plan.omitsDefault
                        ? `if (!(${this.getDefaultCheck(plan)})) ${write}`
                        : write,
                    '}'
                )
            }
        })

        return new Function(
            'plans',
            'writeSingle',
            'getList',
            'writeMap',
            `return function (source, writer, oneofValues) {\n${lines.join('\n')}\n}`
        )(
            this.encodePlans,
            (writer: protobuf.Writer, plan: Proto3RuntimeFieldPlan, value: unknown) =>
                this.writeSingle(writer, plan, value),
            (plan: Proto3RuntimeFieldPlan, value: unknown) => this.getList(plan, value),
            (writer: protobuf.Writer, plan: Proto3RuntimeFieldPlan, value: unknown) =>
                this.writeMap(writer, plan, value)
        ) as Proto3RuntimeEncodeFields
    }

    public encode(value: unknown, writer = protobuf.Writer.create()): protobuf.Writer {
        const source = isUnknownRecord(value) ? value : EMPTY_RECORD
        const oneofValues =
            this.oneofs.length > 0 ? this.resolveOneOfValues(source) : NO_ONEOF_VALUES

        this.encodeFields(source, writer, oneofValues)

        return writer
    }

    private readMapEntry(
        plan: Proto3RuntimeFieldPlan,
        reader: protobuf.Reader,
        map: UnknownRecord
    ): UnknownRecord {
        const end = reader.uint32() + reader.pos
        let key = plan.keyDefault
        let value = plan.valueDefault

        while (reader.pos < end) {
            const tag = reader.uint32()

            switch (tag >>> 3) {
                case 1:
                    key = plan.readKey(reader)
                    break
                case 2:
                    value = plan.messageType
                        ? plan.messageType.decode(reader, reader.uint32())
                        : plan.read(reader)
                    break
                default:
                    reader.skipType(tag & 7)
            }
        }

        if (value === null && plan.messageType) {
            value = plan.messageType.decode(EMPTY_BYTES)
        }

        const mapKey = plan.isLongKey ? String(key) : (key as string)
        const mapValue = plan.toJs ? plan.toJs(value) : value

        if (mapKey === '__proto__') {
            Object.defineProperty(map, mapKey, {
                value: mapValue,
                enumerable: true,
                writable: true,
                configurable: true,
            })
        } else {
            map[mapKey] = mapValue
        }

        return map
    }

    private getRead(plan: Proto3RuntimeFieldPlan, index: number): string {
        if (plan.messageType) {
            return `plans[${index}].messageType.decode(reader, reader.uint32())`
        }

        const read = plan.isLong
            ? `plans[${index}].read(reader)`
            : `reader.${plan.scalarType}()`

        return plan.toJs ? `plans[${index}].toJs(${read})` : read
    }

    private compileFieldDecode(plan: Proto3RuntimeFieldPlan, index: number): string[] {
        const slot = `slot${plan.slot}`
        const read = this.getRead(plan, index)

        if (plan.isMap) {
            return [`${slot} = readMapEntry(plans[${index}], reader, ${slot} ?? {})`]
        }

        if (plan.isRepeated) {
            const push = [
                `if (${slot} === undefined) ${slot} = []`,
                `${slot}.push(${read})`,
            ]

            if (!plan.isPackable) {
                return push
            }

            return [
                `if ((tag & 7) === ${LENGTH_DELIMITED}) {`,
                'const listEnd = reader.uint32() + reader.pos',
                `if (${slot} === undefined && reader.pos < listEnd) ${slot} = []`,
                `while (reader.pos < listEnd) ${slot}.push(${read})`,
                '} else {',
                ...push,
                '}',
            ]
        }

        if (plan.oneofIndex === -1) {
            return [`${slot} = ${read}`]
        }

        return [`${slot} = { $case: ${JSON.stringify(plan.caseName)}, value: ${read} }`]
    }

    private compileDecodeFields(
        plans: readonly Proto3RuntimeFieldPlan[]
    ): Proto3RuntimeDecodeFields {
        const slots = this.slotKeys.map((_, slot) => `slot${slot}`)
        const lines = [
            ...(slots.length > 0 ? [`let ${slots.join(', ')}`] : []),
            'while (reader.pos < end) {',
            'const tag = reader.uint32()',
            'switch (tag >>> 3) {',
        ]

        plans.forEach((plan, index) => {
            lines.push(
                `case ${plan.field.id}: {`,
                ...this.compileFieldDecode(plan, index),
                'break',
                '}'
            )
        })

        lines.push(
            'default:',
            'reader.skipType(tag & 7)',
            '}',
            '}',
            'const result = {}',
            'let value'
        )

        this.slotKeys.forEach((key, slot) => {
            const store = `result[${JSON.stringify(key)}] = value`

            lines.push(`value = slot${slot}`)

            if (this.slotFields[slot] === undefined) {
                lines.push(`if (value !== undefined) ${store}`)

                return
            }

            lines.push(
                `if (value === undefined) value = strategy.getAbsentValue(fields[${slot}])`,
                ...(this.setSlots[slot] ? ['else value = new Set(value)'] : []),
                `if (value !== undefined) ${store}`
            )
        })

        lines.push('return result')

        return new Function(
            'plans',
            'strategy',
            'fields',
            'readMapEntry',
            `return function (reader, end) {\n${lines.join('\n')}\n}`
        )(
            plans,
            this.absentValueStrategy,
            this.slotFields,
            (plan: Proto3RuntimeFieldPlan, reader: protobuf.Reader, map: UnknownRecord) =>
                this.readMapEntry(plan, reader, map)
        ) as Proto3RuntimeDecodeFields
    }

    public decode(input: protobuf.Reader | Uint8Array, length?: number): UnknownRecord {
        const reader =
            input instanceof protobuf.Reader ? input : protobuf.Reader.create(input)

        return this.decodeFields(
            reader,
            length === undefined ? reader.len : reader.pos + length
        )
    }
}
