import type * as protobuf from 'protobufjs'

export type Proto3RuntimeAbsentValueStrategy = {
    getAbsentValue(field: protobuf.Field): unknown
}

export type Proto3RuntimeAbsentValues = {
    optional: unknown
    message: unknown
    string: unknown
    bool: unknown
    bytes: unknown
    number: unknown
    bigint: unknown
    repeated: unknown
    set: unknown
    map: unknown
}
