import type { ReadOnlyProto3Extension } from '#proto3_definition/types/extension'
import type { Proto3ProtosetOptions } from '#proto3_protoset/types/descriptor'

export const getProtosetOptions = function (
    extensions: readonly ReadOnlyProto3Extension[]
): Proto3ProtosetOptions | undefined {
    if (extensions.length === 0) {
        return undefined
    }

    return Object.fromEntries(
        extensions.map((extension) => [
            extension.getProtosetOptionName(),
            extension.value,
        ])
    )
}
