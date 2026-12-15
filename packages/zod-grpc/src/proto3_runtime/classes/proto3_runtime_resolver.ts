import { Proto3RuntimeRootResolver } from '#proto3_runtime/classes/proto3_runtime_root_resolver'
import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import type { Proto3RuntimeDefinition } from '#proto3_runtime/types/runtime'
import type { ReadOnlyProto3File } from '@czfabrics/zod-to-proto'
import type { MethodDefinition, ServiceDefinition } from '@grpc/grpc-js'
import { camelCase } from 'change-case'

export class Proto3RuntimeResolver {
    public constructor(
        private readonly absentValueStrategy: Proto3RuntimeAbsentValueStrategy
    ) {}

    private toBuffer(bytes: Uint8Array): Buffer {
        return Buffer.isBuffer(bytes)
            ? bytes
            : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    }

    public resolveType(
        files: ReadOnlyProto3File | readonly ReadOnlyProto3File[]
    ): Proto3RuntimeDefinition {
        const fileList = [files].flat().map((file) => file.propagateTypePrefix())
        const root = new Proto3RuntimeRootResolver(this.absentValueStrategy).resolveType(
            fileList
        )

        root.resolveAll()

        for (const file of fileList) {
            for (const message of file.getDeepMessages()) {
                if (message.internalName === 'message') {
                    root.lookupType(`${file.packageName}.${message.name}`).setup()
                }
            }
        }

        const services: Record<string, ServiceDefinition> = {}

        for (const file of fileList) {
            for (const service of file.services) {
                const fullName = `${file.packageName}.${service.name}`
                const runtimeService = root.lookupService(fullName)

                const definition: Record<string, MethodDefinition<unknown, unknown>> = {}

                for (const rpcFunction of service.functions) {
                    const method = runtimeService.methods[rpcFunction.name]

                    if (
                        method === undefined ||
                        method.resolvedRequestType === null ||
                        method.resolvedResponseType === null
                    ) {
                        throw new Error(
                            `Cannot resolve runtime types for "${fullName}/${rpcFunction.name}"`
                        )
                    }

                    const requestType = method.resolvedRequestType
                    const responseType = method.resolvedResponseType

                    definition[rpcFunction.name] = {
                        path: `/${fullName}/${rpcFunction.name}`,
                        originalName: camelCase(rpcFunction.name),
                        requestStream: rpcFunction.inStream,
                        responseStream: rpcFunction.outStream,
                        requestSerialize: (value) =>
                            this.toBuffer(requestType.encode(value as object).finish()),
                        requestDeserialize: (bytes) => requestType.decode(bytes),
                        responseSerialize: (value) =>
                            this.toBuffer(responseType.encode(value as object).finish()),
                        responseDeserialize: (bytes) => responseType.decode(bytes),
                    }
                }

                services[fullName] = definition
            }
        }

        return { root, services }
    }
}
