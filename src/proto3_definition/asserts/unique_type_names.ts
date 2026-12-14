import type { ReadOnlyProto3File } from '#proto3_definition/types/file'

export const assertsUniqueTypeNames = function (file: ReadOnlyProto3File): void {
    const idsByName = new Map<string, string>()

    for (const message of file.propagateTypePrefix().getDeepMessages()) {
        const knownId = idsByName.get(message.name)

        if (knownId === undefined) {
            idsByName.set(message.name, message.id)

            continue
        }

        if (knownId !== message.id) {
            throw new Error(
                `Two different schemas convert to the proto type "${message.name}": give one of them its own name with \`setProtoMeta(schema, { protoDefinitionName })\``
            )
        }
    }
}
