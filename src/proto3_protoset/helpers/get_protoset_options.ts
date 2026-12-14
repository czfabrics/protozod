import type {
    ReadOnlyAnyProto3ExtensionValue,
    ReadOnlyProto3Extension,
} from '#proto3_definition/types/extension'
import type { Proto3ProtosetOptions } from '#proto3_protoset/types/descriptor'

const toProtosetValue = function (value: ReadOnlyAnyProto3ExtensionValue): unknown {
    if (typeof value === 'bigint') {
        return value.toString()
    }

    if (Array.isArray(value)) {
        return value.map(toProtosetValue)
    }

    if (typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([key, entry]) => [key, toProtosetValue(entry)])
        )
    }

    return value
}

export const getProtosetOptions = function (
    extensions: readonly ReadOnlyProto3Extension[]
): Proto3ProtosetOptions | undefined {
    if (extensions.length === 0) {
        return undefined
    }

    return Object.fromEntries(
        extensions.map((extension) => [
            extension.getProtosetOptionName(),
            toProtosetValue(extension.value),
        ])
    )
}
