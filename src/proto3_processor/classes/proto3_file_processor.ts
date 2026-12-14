import { fileContentMatter } from '#file/classes/content_matter'
import type { FileContentMatter } from '#file/types/content_matter'
import { ReadOnlyProto3Extension } from '#proto3_definition/types/extension'
import { ReadOnlyProto3File } from '#proto3_definition/types/file'
import { ReadOnlyAnyProto3Message } from '#proto3_definition/types/messages'
import { ReadOnlyProto3RpcService } from '#proto3_definition/types/service'
import { ReadOnlyProto3ImportedType } from '#proto3_definition/types/types'
import { Proto3ImportProcessor } from '#proto3_processor/classes/proto3_import_processor'
import { Proto3MessageProcessor } from '#proto3_processor/classes/proto3_message_processor'
import { Proto3RecordExtensionProcessor } from '#proto3_processor/classes/proto3_record_extension_processor'
import { Proto3ServiceProcessor } from '#proto3_processor/classes/proto3_service_processor'

export class Proto3FileProcessor {
    private getImportContent(
        importedTypes: readonly ReadOnlyProto3ImportedType[]
    ): FileContentMatter {
        const content = fileContentMatter()
        const processor = new Proto3ImportProcessor(content)

        processor.process(importedTypes)

        return content
    }

    private getRecordExtensionContent(
        extension: ReadOnlyProto3Extension
    ): FileContentMatter {
        const extensionContent = fileContentMatter()
        const extensionProcessor = new Proto3RecordExtensionProcessor(extensionContent)

        extensionProcessor.process(extension)

        return extensionContent
    }

    private getExtensionContents(
        extensions: readonly ReadOnlyProto3Extension[]
    ): FileContentMatter[] {
        const contents: FileContentMatter[] = []

        for (const extension of extensions) {
            const content = this.getRecordExtensionContent(extension)

            if (content.isEmpty()) {
                continue
            }

            contents.push(content)
        }

        return contents
    }

    private getServiceContent(
        services: readonly ReadOnlyProto3RpcService[]
    ): FileContentMatter {
        const content = fileContentMatter()
        const processor = new Proto3ServiceProcessor(content)

        let isFirst = true

        for (const service of services) {
            if (!isFirst) {
                content.endLine().endLine()
            }

            processor.process(service)

            isFirst = false
        }

        return content
    }

    private getMessageContent(
        messages: readonly ReadOnlyAnyProto3Message[]
    ): FileContentMatter {
        const content = fileContentMatter()
        const processor = new Proto3MessageProcessor(content)

        let isFirst = true

        for (const message of messages) {
            if (!isFirst) {
                content.endLine().endLine()
            }

            processor.process(message)

            isFirst = false
        }

        return content
    }

    public process(file: ReadOnlyProto3File): FileContentMatter {
        file = file.propagateTypePrefix()

        const content = fileContentMatter()
        const importedTypes = file.getDeepImportedTypes()
        const importContent = this.getImportContent(importedTypes)
        const extensionContents = this.getExtensionContents(file.extensions)
        const serviceContent = this.getServiceContent(file.services)
        const messages = file.getDeepMessages()
        const messageContent = this.getMessageContent(messages)

        content.write(`syntax = "${file.syntax}";`)

        if (!importContent.isEmpty()) {
            content.endLine().endLine().write(importContent)
        }

        content.endLine().endLine().write(`package ${file.packageName};`)

        if (extensionContents.length > 0) {
            content.endLine().endLine()

            let isFirst = true

            for (const extensionContent of extensionContents) {
                if (!isFirst) {
                    extensionContent.endLine()
                }

                content.write(extensionContent)

                isFirst = false
            }
        }

        if (!serviceContent.isEmpty()) {
            content.endLine().endLine().write(serviceContent)
        }

        if (!messageContent.isEmpty()) {
            content.endLine().endLine().write(messageContent)
        }

        return content
    }
}
