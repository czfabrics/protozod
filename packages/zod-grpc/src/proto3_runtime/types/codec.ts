import type { UnknownRecord } from '@czfabrics/zod-to-proto'
import type * as protobuf from 'protobufjs'

export type Proto3RuntimeLongValue = {
    toNumber(): number
    toString(): string
}

export type Proto3RuntimeRead = (reader: protobuf.Reader) => unknown

export type Proto3RuntimeWrite = (writer: protobuf.Writer, value: any) => protobuf.Writer

export type Proto3RuntimeFieldPlan = {
    field: protobuf.Field
    slot: number
    oneofIndex: number
    caseName: string
    tag: number
    delimitedTag: number
    isMap: boolean
    isRepeated: boolean
    isSet: boolean
    isPacked: boolean
    isPackable: boolean
    isLong: boolean
    omitsDefault: boolean
    messageType: protobuf.Type | undefined
    scalarType: string
    read: Proto3RuntimeRead
    write: Proto3RuntimeWrite
    toJs: ((value: unknown) => unknown) | undefined
    toProto: (value: unknown) => unknown
    keyTag: number
    valueTag: number
    isLongKey: boolean
    readKey: Proto3RuntimeRead
    writeKey: Proto3RuntimeWrite
    keyDefault: unknown
    getValueDefault: () => unknown
}

export type Proto3RuntimeOneOfPlan = {
    key: string
    members: readonly Proto3RuntimeFieldPlan[]
    membersByCase: Map<string, Proto3RuntimeFieldPlan>
}

export type Proto3RuntimeOneOfValue = {
    plan: Proto3RuntimeFieldPlan
    value: unknown
}

export type Proto3RuntimeEncodeFields = (
    source: UnknownRecord,
    writer: protobuf.Writer,
    oneofValues: readonly (Proto3RuntimeOneOfValue | undefined)[]
) => void

export type Proto3RuntimeDecodeFields = (
    reader: protobuf.Reader,
    end: number
) => UnknownRecord
