import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as protobuf from 'protobufjs'
import * as descriptor from 'protobufjs/ext/descriptor'

const EXTERNAL_SET_PATH = join(__dirname, '../../external_proto/external.binpb')

type DescriptorRootConstructor = typeof protobuf.Root & {
    fromDescriptor(set: protobuf.Message): protobuf.Root
}

export const getDescriptorRoot = function (): {
    root: protobuf.Root
    files: protobuf.Message[]
} {
    const bytes = readFileSync(EXTERNAL_SET_PATH)
    const root = (protobuf.Root as DescriptorRootConstructor).fromDescriptor(
        descriptor.FileDescriptorSet.decode(bytes)
    )

    root.resolveAll()

    //// decoded again through the vendored types, which know the custom options the built-in descriptor drops
    const set = root.lookupType('google.protobuf.FileDescriptorSet').decode(bytes)

    return { root, files: (set as unknown as { file: protobuf.Message[] }).file }
}
