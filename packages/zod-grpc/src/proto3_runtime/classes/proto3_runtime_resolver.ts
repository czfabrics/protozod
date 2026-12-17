import { Proto3RuntimeBufferWriter } from '#proto3_runtime/classes/proto3_runtime_buffer_writer'
import { Proto3RuntimeRootResolver } from '#proto3_runtime/classes/proto3_runtime_root_resolver'
import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import type { Proto3RuntimeDefinition } from '#proto3_runtime/types/runtime'
import type { ReadOnlyProto3File } from '@czfabrics/zod-to-proto'
import type { MethodDefinition, ServiceDefinition } from '@grpc/grpc-js'
import { camelCase } from 'change-case'
import type protobuf from 'protobufjs'

export class Proto3RuntimeResolver {
    public constructor(
        private readonly absentValueStrategy: Proto3RuntimeAbsentValueStrategy
    ) {}

    private serialize(type: protobuf.Type, value: unknown): Buffer {
        const writer = new Proto3RuntimeBufferWriter()

        try {
            type.encode(value as object, writer)
        } catch (error) {
            try {
                writer.finish()
            } catch {
                //// an encode that threw inside a nested message leaves its fork open
            }

            throw error
        }

        return writer.finish()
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
                        requestSerialize: (value) => this.serialize(requestType, value),
                        requestDeserialize: (bytes) => requestType.decode(bytes),
                        responseSerialize: (value) => this.serialize(responseType, value),
                        responseDeserialize: (bytes) => responseType.decode(bytes),
                    }
                }

                services[fullName] = definition
            }
        }

        return { root, services }
    }
}
