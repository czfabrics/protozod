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

const isPlainObject = function (value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export const getProtosetOptions = function (
    extensions: readonly ReadOnlyProto3Extension[]
): Proto3ProtosetOptions | undefined {
    if (extensions.length === 0) {
        return undefined
    }

    const options: Record<string, unknown> = {}

    for (const extension of extensions) {
        const name = extension.getProtosetOptionName()
        const value = toProtosetValue(extension.value)
        const current = options[name]

        options[name] =
            isPlainObject(current) && isPlainObject(value)
                ? { ...current, ...value }
                : value
    }

    return options
}
