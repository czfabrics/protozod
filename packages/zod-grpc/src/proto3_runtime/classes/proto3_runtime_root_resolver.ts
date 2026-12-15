import { Proto3RuntimeAnyMessageResolver } from '#proto3_runtime/classes/proto3_runtime_any_message_resolver'
import { Proto3RuntimeServiceResolver } from '#proto3_runtime/classes/proto3_runtime_service_resolver'
import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import type { Proto3RuntimeNested } from '#proto3_runtime/types/descriptor'
import type {
    ReadOnlyProto3File,
    ReadOnlyProto3ImportedType,
} from '@czfabrics/zod-to-proto'
import protobuf from 'protobufjs'

export class Proto3RuntimeRootResolver {
    public constructor(
        private readonly absentValueStrategy: Proto3RuntimeAbsentValueStrategy
    ) {}

    private getCommonNested(importPath: string): Proto3RuntimeNested {
        const commonFile = protobuf.common.get(importPath)

        if (commonFile?.nested === undefined) {
            throw new Error(
                `Cannot resolve imported type from "${importPath}" at runtime: only the protobufjs well-known types are bundled`
            )
        }

        return commonFile.nested
    }

    private getUniqueImportPaths(
        importedTypes: readonly ReadOnlyProto3ImportedType[]
    ): readonly string[] {
        return [...new Set(importedTypes.map((imported) => imported.importPath))]
    }

    public resolveType(
        files: ReadOnlyProto3File | readonly ReadOnlyProto3File[]
    ): protobuf.Root {
        const fileList = [files].flat()
        const anyMessageResolver = new Proto3RuntimeAnyMessageResolver(
            this.absentValueStrategy
        )
        const serviceResolver = new Proto3RuntimeServiceResolver()

        const root = new protobuf.Root()

        for (const file of fileList) {
            const namespace = root.define(file.packageName)

            for (const message of file.getDeepMessages()) {
                namespace.add(anyMessageResolver.resolveType(message))
            }

            for (const service of file.services) {
                namespace.add(serviceResolver.resolveType(service))
            }
        }

        for (const importPath of this.getUniqueImportPaths(
            fileList.flatMap((file) => file.getDeepImportedTypesWithoutExtensions())
        )) {
            root.addJSON(this.getCommonNested(importPath))
        }

        return root
    }
}
