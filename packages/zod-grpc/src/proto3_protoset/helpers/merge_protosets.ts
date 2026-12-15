import { getFileDescriptorName } from '#proto3_protoset/helpers/get_file_descriptor_name'
import protobuf from 'protobufjs'

const FILE_TAG = (1 << 3) | 2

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
            const name = getFileDescriptorName(file)

            if (name !== undefined) {
                if (names.has(name)) {
                    continue
                }

                names.add(name)
            }

            writer.uint32(FILE_TAG).bytes(file)
        }
    }

    return writer.finish()
}
