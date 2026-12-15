import type { ReadOnlyProto3File } from '#proto3_definition/types/file'
import type { ReadOnlyAnyProto3Message } from '#proto3_definition/types/messages'

export type Proto3TypePrefixes = ReadonlyMap<string, readonly string[]>

const getCommonPrefix = function (
    left: readonly string[],
    right: readonly string[]
): readonly string[] {
    const common: string[] = []

    for (const [index, prefix] of left.entries()) {
        if (right[index] !== prefix) {
            break
        }

        common.push(prefix)
    }

    return common
}

const getOwnPrefix = function (typePrefix: string | null): string[] {
    return typePrefix === null ? [] : [typePrefix]
}

export const Proto3TypePrefixes = {
    fromFile: function (file: ReadOnlyProto3File): Proto3TypePrefixes {
        const typePrefixes = new Map<string, readonly string[]>()

        const addUsage = function (
            messages: readonly ReadOnlyAnyProto3Message[],
            prefixList: readonly string[]
        ): void {
            for (const message of messages) {
                const current = typePrefixes.get(message.id)

                typePrefixes.set(
                    message.id,
                    current === undefined
                        ? prefixList
                        : getCommonPrefix(current, prefixList)
                )
            }
        }

        const filePrefix = getOwnPrefix(file.typePrefix)

        for (const service of file.services) {
            const servicePrefix = [...filePrefix, ...getOwnPrefix(service.typePrefix)]

            for (const rpcFunction of service.functions) {
                addUsage(rpcFunction.getDeepMessages(), [
                    ...servicePrefix,
                    ...getOwnPrefix(rpcFunction.typePrefix),
                ])
            }
        }

        for (const message of file.unscopedMessages) {
            addUsage(message.getDeepMessages(), [])
        }

        return typePrefixes
    },
} as const
