import protobuf from 'protobufjs'

const FILE_TAG = (1 << 3) | 2

const NAME_FIELD_NUMBER = 1

const readFileName = function (file: Uint8Array): string | undefined {
    const reader = protobuf.Reader.create(file)

    while (reader.pos < reader.len) {
        const tag = reader.uint32()

        if (tag >>> 3 === NAME_FIELD_NUMBER) {
            return reader.string()
        }

        reader.skipType(tag & 7)
    }

    return undefined
}

//// files are copied as raw bytes: decoding and encoding them again would drop their custom options
export const mergeProtosets = function (protosets: readonly Uint8Array[]): Uint8Array {
    const writer = protobuf.Writer.create()
    const names = new Set<string>()

    for (const protoset of protosets) {
        const reader = protobuf.Reader.create(protoset)

        while (reader.pos < reader.len) {
            const tag = reader.uint32()

            if (tag !== FILE_TAG) {
                reader.skipType(tag & 7)

                continue
            }

            const file = reader.bytes()
            const name = readFileName(file)

            if (name !== undefined && names.has(name)) {
                continue
            }

            if (name !== undefined) {
                names.add(name)
            }

            writer.uint32(FILE_TAG).bytes(file)
        }
    }

    return writer.finish()
}
