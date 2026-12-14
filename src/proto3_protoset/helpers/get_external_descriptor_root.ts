import { EXTERNAL_DESCRIPTOR_SET } from '#proto3_protoset/assets/external_descriptor_set'
import type { Proto3ProtosetExternalSet } from '#proto3_protoset/types/descriptor'
import * as protobuf from 'protobufjs'
import * as descriptor from 'protobufjs/ext/descriptor'

type DescriptorRootConstructor = typeof protobuf.Root & {
    fromDescriptor(set: protobuf.Message): protobuf.Root
}

export const getExternalDescriptorRoot = function (): Proto3ProtosetExternalSet {
    const bytes = Buffer.from(EXTERNAL_DESCRIPTOR_SET, 'base64')
    const root = (protobuf.Root as DescriptorRootConstructor).fromDescriptor(
        descriptor.FileDescriptorSet.decode(bytes)
    )

    root.resolveAll()

    //// decoded again through the vendored types, which know the custom options the
    //// built-in descriptor drops
    const set = root.lookupType('google.protobuf.FileDescriptorSet').decode(bytes)

    return { root, files: (set as unknown as { file: protobuf.Message[] }).file }
}
