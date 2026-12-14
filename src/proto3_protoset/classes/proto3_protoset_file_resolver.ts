import type { ReadOnlyProto3File } from '#proto3_definition/types/file'
import type { ReadOnlyProto3ImportedType } from '#proto3_definition/types/types'
import { Proto3ProtosetEnumResolver } from '#proto3_protoset/classes/proto3_protoset_enum_resolver'
import { Proto3ProtosetMessageResolver } from '#proto3_protoset/classes/proto3_protoset_message_resolver'
import { Proto3ProtosetServiceResolver } from '#proto3_protoset/classes/proto3_protoset_service_resolver'
import { getProtosetOptions } from '#proto3_protoset/helpers/get_protoset_options'
import type {
    Proto3ProtosetContext,
    Proto3ProtosetFileDescriptor,
} from '#proto3_protoset/types/descriptor'
import type * as protobuf from 'protobufjs'

export class Proto3ProtosetFileResolver {
    private readonly enumResolver = new Proto3ProtosetEnumResolver()

    private getUniqueImportPaths(
        importedTypes: readonly ReadOnlyProto3ImportedType[]
    ): readonly string[] {
        return [...new Set(importedTypes.map((imported) => imported.importPath))]
    }

    public resolveType(
        file: ReadOnlyProto3File,
        externalRoot: protobuf.Root
    ): Proto3ProtosetFileDescriptor {
        const context: Proto3ProtosetContext = {
            packageName: file.packageName,
            externalRoot,
        }

        const messageResolver = new Proto3ProtosetMessageResolver(context)
        const serviceResolver = new Proto3ProtosetServiceResolver(context)

        const messages = file.getDeepMessages()

        return {
            name: `${file.packageName.replaceAll('.', '/')}.proto`,
            package: file.packageName,
            syntax: 'proto3',
            dependency: [...this.getUniqueImportPaths(file.getDeepImportedTypes())],
            message_type: messages.map((message) =>
                message.internalName === 'message'
                    ? messageResolver.resolveType(message)
                    : this.enumResolver.resolveType(message)
            ),
            service: file.services.map((service) => serviceResolver.resolveType(service)),
            options: getProtosetOptions(file.extensions),
        }
    }
}
