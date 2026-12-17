import { Proto3ProtosetExternalDescriptorRoot } from '#proto3_protoset/classes/proto3_protoset_external_descriptor_root'
import { Proto3ProtosetFileResolver } from '#proto3_protoset/classes/proto3_protoset_file_resolver'
import type { ReadOnlyProto3File } from '@czfabrics/zod-to-proto'
import type * as protobuf from 'protobufjs'

type ExternalFile = protobuf.Message & {
    name: string
    dependency: string[]
}

export class Proto3ProtosetResolver {
    private readonly fileResolver = new Proto3ProtosetFileResolver()
    private readonly externalDescriptorRoot = new Proto3ProtosetExternalDescriptorRoot()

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

        const { root, files } = this.externalDescriptorRoot.get()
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
