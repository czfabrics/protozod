import { Proto3RuntimeScalarFieldResolver } from '#proto3_runtime/classes/proto3_runtime_scalar_field_resolver'
import { isOptionalField } from '#proto3_runtime/helpers/is_optional_field'
import { isSetField } from '#proto3_runtime/helpers/is_set_field'
import { isUnknownRecord } from '#proto3_runtime/helpers/is_unknown_record'
import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import type {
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

const LONG_TYPES = new Set(['int64', 'uint64', 'sint64', 'fixed64', 'sfixed64'])

const LENGTH_DELIMITED = 2

const EMPTY_RECORD: UnknownRecord = {}

export class Proto3RuntimeMessageCodec {
    private readonly scalarFieldResolver = new Proto3RuntimeScalarFieldResolver()
    private readonly plansById: (Proto3RuntimeFieldPlan | undefined)[] = []
    private readonly encodePlans: readonly Proto3RuntimeFieldPlan[]
    private readonly oneofs: readonly Proto3RuntimeOneOfPlan[]
    private readonly slotKeys: readonly string[]
    private readonly slotFields: readonly (protobuf.Field | undefined)[]
    private readonly setSlots: readonly boolean[]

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
            this.plansById[field.id] = plan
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
    }

    private readNothing(): undefined {
        return undefined
    }

    private writeNothing(writer: protobuf.Writer): protobuf.Writer {
        return writer
    }

    private convertBigInt(value: unknown): unknown {
        return typeof value === 'bigint' ? value.toString() : value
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
            read: messageType ? this.readNothing : READERS[type]!,
            write: messageType ? this.writeNothing : WRITERS[type]!,
            toJs: isConverted
                ? (value) => scalarFieldResolver.resolveJsValue(field, value)
                : undefined,
            toProto: isConverted
                ? (value) => scalarFieldResolver.resolveProtoValue(field, value)
                : this.convertBigInt,
            keyTag: (8 | BASIC_WIRE_TYPES[keyType]!) >>> 0,
            valueTag: (16 | wireType) >>> 0,
            isLongKey: LONG_TYPES.has(keyType),
            readKey: READERS[keyType]!,
            writeKey: WRITERS[keyType]!,
            keyDefault: DEFAULT_VALUES[keyType],
            valueDefault: messageType ? null : DEFAULT_VALUES[type],
        }
    }

    private isDefault(plan: Proto3RuntimeFieldPlan, protoValue: unknown): boolean {
        if (plan.isLong) {
            return String(protoValue) === '0'
        }

        if (protoValue instanceof Uint8Array) {
            return protoValue.length === 0
        }

        return Object.is(protoValue, 0) || protoValue === '' || protoValue === false
    }

    private getOneOfMember(
        oneof: Proto3RuntimeOneOfPlan,
        caseName: string
    ): Proto3RuntimeFieldPlan | null {
        let member = oneof.membersByCase.get(caseName)

        if (member === undefined) {
            const memberName = snakeCase(caseName)

            member = oneof.members.find((plan) => plan.field.name === memberName) ?? null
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

        if (plan.omitsDefault && this.isDefault(plan, protoValue)) {
            return
        }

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

    private writeList(
        writer: protobuf.Writer,
        plan: Proto3RuntimeFieldPlan,
        value: unknown
    ): void {
        const list = this.getList(plan, value)

        if (list.length === 0) {
            return
        }

        if (plan.isPacked) {
            writer.uint32(plan.delimitedTag).fork()

            for (const item of list) {
                plan.write(writer, plan.toProto(item))
            }

            writer.ldelim()

            return
        }

        for (const item of list) {
            if (plan.messageType) {
                plan.messageType
                    .encode(plan.toProto(item) as object, writer.uint32(plan.tag).fork())
                    .ldelim()
            } else {
                plan.write(writer.uint32(plan.tag), plan.toProto(item))
            }
        }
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

    public encode(value: unknown, writer = protobuf.Writer.create()): protobuf.Writer {
        const source = isUnknownRecord(value) ? value : EMPTY_RECORD
        const oneofValues = this.oneofs.length > 0 ? this.resolveOneOfValues(source) : []

        for (const plan of this.encodePlans) {
            let fieldValue: unknown

            if (plan.oneofIndex === -1) {
                fieldValue = source[this.slotKeys[plan.slot]!]
            } else {
                const oneofValue = oneofValues[plan.oneofIndex]

                if (oneofValue?.plan !== plan) {
                    continue
                }

                fieldValue = oneofValue.value
            }

            if (fieldValue === undefined || fieldValue === null) {
                continue
            }

            if (plan.isMap) {
                this.writeMap(writer, plan, fieldValue)
            } else if (plan.isRepeated) {
                this.writeList(writer, plan, fieldValue)
            } else {
                this.writeSingle(writer, plan, fieldValue)
            }
        }

        return writer
    }

    private readValue(plan: Proto3RuntimeFieldPlan, reader: protobuf.Reader): unknown {
        if (plan.messageType) {
            return plan.messageType.decode(reader, reader.uint32())
        }

        const value = plan.read(reader)

        return plan.toJs ? plan.toJs(value) : value
    }

    private readList(
        plan: Proto3RuntimeFieldPlan,
        reader: protobuf.Reader,
        wireType: number,
        values: unknown[]
    ): void {
        const list = (values[plan.slot] ??= []) as unknown[]

        if (plan.isPackable && wireType === LENGTH_DELIMITED) {
            const end = reader.uint32() + reader.pos

            while (reader.pos < end) {
                list.push(this.readValue(plan, reader))
            }

            return
        }

        list.push(this.readValue(plan, reader))
    }

    private readMapEntry(
        plan: Proto3RuntimeFieldPlan,
        reader: protobuf.Reader,
        values: unknown[]
    ): void {
        const map = (values[plan.slot] ??= {}) as UnknownRecord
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

        map[plan.isLongKey ? String(key) : (key as string)] = plan.toJs
            ? plan.toJs(value)
            : value
    }

    public decode(input: protobuf.Reader | Uint8Array, length?: number): UnknownRecord {
        const reader =
            input instanceof protobuf.Reader ? input : protobuf.Reader.create(input)
        const end = length === undefined ? reader.len : reader.pos + length
        const values: unknown[] = new Array(this.slotKeys.length)

        while (reader.pos < end) {
            const tag = reader.uint32()
            const plan = this.plansById[tag >>> 3]

            if (plan === undefined) {
                reader.skipType(tag & 7)
            } else if (plan.isMap) {
                this.readMapEntry(plan, reader, values)
            } else if (plan.isRepeated) {
                this.readList(plan, reader, tag & 7, values)
            } else if (plan.oneofIndex === -1) {
                values[plan.slot] = this.readValue(plan, reader)
            } else {
                values[plan.slot] = {
                    $case: plan.caseName,
                    value: this.readValue(plan, reader),
                }
            }
        }

        return this.resolveJsShape(values)
    }

    private resolveJsShape(values: unknown[]): UnknownRecord {
        const result: UnknownRecord = {}

        for (let slot = 0; slot < values.length; slot++) {
            let value = values[slot]

            if (value === undefined) {
                const field = this.slotFields[slot]

                if (field === undefined) {
                    continue
                }

                value = this.absentValueStrategy.getAbsentValue(field)

                if (value === undefined) {
                    continue
                }
            } else if (this.setSlots[slot]) {
                value = new Set(value as unknown[])
            }

            result[this.slotKeys[slot]!] = value
        }

        return result
    }
}
