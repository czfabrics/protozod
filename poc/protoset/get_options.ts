import type { ReadOnlyProto3Extension } from '#proto3_definition/types/extension'

export const getOptions = function (
    extensions: readonly ReadOnlyProto3Extension[]
): Record<string, unknown> | undefined {
    if (extensions.length === 0) {
        return undefined
    }

    const entries = extensions.map((extension) => {
        const optionName =
            extension.key.internalName === 'imported_type'
                ? `.${extension.key.typeReference}`
                : extension.key.typeReference

        return [optionName, extension.value]
    })

    return Object.fromEntries(entries)
}
