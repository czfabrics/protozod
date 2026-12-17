import protobuf from 'protobufjs'

const NAME_FIELD_NUMBER = 1

export const getFileDescriptorName = function (file: Uint8Array): string | undefined {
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
