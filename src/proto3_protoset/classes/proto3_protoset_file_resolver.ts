import type { ReadOnlyProto3File } from '#proto3_definition/types/file'
import type {
    ReadOnlyAnyProto3Message,
    ReadOnlyProto3Enum,
    ReadOnlyProto3Message,
} from '#proto3_definition/types/messages'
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

    //// `getDeepMessages` concatenates every branch it walks, so a message reused by two
    //// functions comes back twice and would be declared twice in the descriptor
    private getUniqueMessages(
        file: ReadOnlyProto3File
    ): readonly ReadOnlyAnyProto3Message[] {
        return file.getDeepMessages().reduceRight((accumulator, message) => {
            const isAlreadyPresent = accumulator.some(
                (accumulated) => accumulated.id === message.id
            )

            if (isAlreadyPresent) {
                return accumulator
            }

            return [...accumulator, message]
        }, [] as ReadOnlyAnyProto3Message[])
    }

    private getUniqueImportPaths(
        importedTypes: readonly ReadOnlyProto3ImportedType[]
    ): readonly string[] {
        return [...new Set(importedTypes.map((imported) => imported.importPath))]
    }

    public resolveType(
        file: ReadOnlyProto3File,
        externalRoot: protobuf.Root
    ): Proto3ProtosetFileDescriptor {
        const context: Proto3ProtosetContext = { packageName: file.packageName, externalRoot }

        const messageResolver = new Proto3ProtosetMessageResolver(context)
        const serviceResolver = new Proto3ProtosetServiceResolver(context)

        const messages = this.getUniqueMessages(file)

        return {
            name: `${file.packageName.replaceAll('.', '/')}.proto`,
            package: file.packageName,
            syntax: 'proto3',
            dependency: [...this.getUniqueImportPaths(file.getDeepImportedTypes())],
            message_type: messages
                .filter(
                    (message): message is ReadOnlyProto3Message =>
                        message.internalName === 'message'
                )
                .map((message) => messageResolver.resolveType(message)),
            enum_type: messages
                .filter(
                    (message): message is ReadOnlyProto3Enum =>
                        message.internalName === 'enum'
                )
                .map((messageEnum) => this.enumResolver.resolveType(messageEnum)),
            service: file.services.map((service) => serviceResolver.resolveType(service)),
            options: getProtosetOptions(file.extensions),
        }
    }
}
