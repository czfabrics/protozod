import type { ReadOnlyProto3File } from '#proto3_definition/types/file'
import { Proto3ProtosetFileResolver } from '#proto3_protoset/classes/proto3_protoset_file_resolver'
import { getExternalDescriptorRoot } from '#proto3_protoset/helpers/get_external_descriptor_root'
import type * as protobuf from 'protobufjs'

type ExternalFile = protobuf.Message & {
    name: string
    dependency: string[]
}

export class Proto3ProtosetResolver {
    private readonly fileResolver = new Proto3ProtosetFileResolver()

    private getImportedFiles(
        files: readonly protobuf.Message[],
        dependencies: readonly string[]
    ): readonly protobuf.Message[] {
        const externalFiles = files as readonly ExternalFile[]
        const filesByName = new Map(externalFiles.map((file) => [file.name, file]))
        const importedNames = new Set<string>()

        const visit = (name: string) => {
            if (importedNames.has(name)) {
                return
            }

            importedNames.add(name)

            for (const dependency of filesByName.get(name)?.dependency ?? []) {
                visit(dependency)
            }
        }

        dependencies.forEach(visit)

        return externalFiles.filter((file) => importedNames.has(file.name))
    }

    public resolveType(file: ReadOnlyProto3File): Uint8Array {
        file = file.propagateTypePrefix()

        const { root, files } = getExternalDescriptorRoot()
        const FileDescriptorSet = root.lookupType('google.protobuf.FileDescriptorSet')
        const generatedFile = this.fileResolver.resolveType(file, root)
        const set = FileDescriptorSet.fromObject({
            file: [
                ...this.getImportedFiles(files, generatedFile.dependency),
                generatedFile,
            ],
        })

        return FileDescriptorSet.encode(set).finish()
    }
}
