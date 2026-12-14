import type { ReadOnlyProto3File } from '#proto3_definition/types/file'
import { Proto3ProtosetFileResolver } from '#proto3_protoset/classes/proto3_protoset_file_resolver'
import { getExternalDescriptorRoot } from '#proto3_protoset/helpers/get_external_descriptor_root'

export class Proto3ProtosetResolver {
    private readonly fileResolver = new Proto3ProtosetFileResolver()

    public resolveType(file: ReadOnlyProto3File): Uint8Array {
        file = file.propagateTypePrefix()

        const { root, files } = getExternalDescriptorRoot()
        const FileDescriptorSet = root.lookupType('google.protobuf.FileDescriptorSet')
        const set = FileDescriptorSet.fromObject({
            file: [...files, this.fileResolver.resolveType(file, root)],
        })

        return FileDescriptorSet.encode(set).finish()
    }
}
