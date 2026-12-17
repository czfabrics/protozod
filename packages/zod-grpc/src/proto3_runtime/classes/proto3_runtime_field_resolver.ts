import { Proto3RuntimeDynamicSizeFieldResolver } from '#proto3_runtime/classes/proto3_runtime_dynamic_size_field_resolver'
import { Proto3RuntimeScalarFieldResolver } from '#proto3_runtime/classes/proto3_runtime_scalar_field_resolver'
import type {
    ReadOnlyProto3MessageField,
    ReadOnlyProto3MessageOneOfFieldSubField,
} from '@czfabrics/zod-to-proto'
import type * as protobuf from 'protobufjs'
import { match } from 'ts-pattern'

export class Proto3RuntimeFieldResolver {
    private readonly scalarFieldResolver = new Proto3RuntimeScalarFieldResolver()
    private readonly dynamicSizeFieldResolver =
        new Proto3RuntimeDynamicSizeFieldResolver()

    public resolveType(
        field: ReadOnlyProto3MessageField | ReadOnlyProto3MessageOneOfFieldSubField
    ): protobuf.Field | protobuf.MapField {
        return match(field.type)
            .returnType<protobuf.Field | protobuf.MapField>()
            .with({ internalName: 'map' }, { internalName: 'repeated' }, (type) => {
                return this.dynamicSizeFieldResolver.resolveType(field, type)
            })
            .otherwise(() => this.scalarFieldResolver.resolveType(field))
    }
}
