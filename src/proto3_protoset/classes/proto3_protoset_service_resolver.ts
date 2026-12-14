import type { ReadOnlyProto3RpcFunction } from '#proto3_definition/types/functions'
import type { ReadOnlyProto3RpcService } from '#proto3_definition/types/service'
import { getProtosetOptions } from '#proto3_protoset/helpers/get_protoset_options'
import type {
    Proto3ProtosetContext,
    Proto3ProtosetServiceDescriptor,
} from '#proto3_protoset/types/descriptor'

export class Proto3ProtosetServiceResolver {
    public constructor(private readonly context: Proto3ProtosetContext) {}

    private getTypeName(type: ReadOnlyProto3RpcFunction['in']): string {
        return type.internalName === 'imported_type'
            ? `.${type.typeReference}`
            : `.${this.context.packageName}.${type.name}`
    }

    public resolveType(
        service: ReadOnlyProto3RpcService
    ): Proto3ProtosetServiceDescriptor {
        return {
            name: service.name,
            method: service.functions.map((rpcFunction) => ({
                name: rpcFunction.name,
                input_type: this.getTypeName(rpcFunction.in),
                output_type: this.getTypeName(rpcFunction.out),
                client_streaming: rpcFunction.inStream,
                server_streaming: rpcFunction.outStream,
                options: getProtosetOptions(rpcFunction.extensions),
            })),
            options: getProtosetOptions(service.extensions),
        }
    }
}
