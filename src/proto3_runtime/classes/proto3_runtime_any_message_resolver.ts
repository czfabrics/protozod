import type { ReadOnlyAnyProto3Message } from '#proto3_definition/types/messages'
import { Proto3RuntimeEnumResolver } from '#proto3_runtime/classes/proto3_runtime_enum_resolver'
import { Proto3RuntimeMessageResolver } from '#proto3_runtime/classes/proto3_runtime_message_resolver'
import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import type * as protobuf from 'protobufjs'
import { match } from 'ts-pattern'

export class Proto3RuntimeAnyMessageResolver {
    private readonly enumResolver = new Proto3RuntimeEnumResolver()
    private readonly messageResolver: Proto3RuntimeMessageResolver

    public constructor(absentValueStrategy: Proto3RuntimeAbsentValueStrategy) {
        this.messageResolver = new Proto3RuntimeMessageResolver(absentValueStrategy)
    }

    public resolveType(anyMessage: ReadOnlyAnyProto3Message): protobuf.Type {
        return match(anyMessage)
            .returnType<protobuf.Type>()
            .with({ internalName: 'enum' }, (messageEnum) => {
                return this.enumResolver.resolveType(messageEnum)
            })
            .with({ internalName: 'message' }, (message) => {
                return this.messageResolver.resolveType(message)
            })
            .exhaustive()
    }
}
