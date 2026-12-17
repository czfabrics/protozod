import { Proto3RuntimeFieldResolver } from '#proto3_runtime/classes/proto3_runtime_field_resolver'
import { Proto3RuntimeMessageCodec } from '#proto3_runtime/classes/proto3_runtime_message_codec'
import { pinProto3Edition } from '#proto3_runtime/helpers/pin_proto3_edition'
import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import type { ReadOnlyProto3Message } from '@czfabrics/zod-to-proto'
import protobuf from 'protobufjs'

export class Proto3RuntimeMessageResolver {
    private readonly fieldResolver = new Proto3RuntimeFieldResolver()

    public constructor(
        private readonly absentValueStrategy: Proto3RuntimeAbsentValueStrategy
    ) {}

    public resolveType(message: ReadOnlyProto3Message): protobuf.Type {
        const type = pinProto3Edition(new protobuf.Type(message.name))
        const oneofs: protobuf.OneOf[] = []

        for (const field of message.fields) {
            if (field.internalName === 'message_field') {
                type.add(this.fieldResolver.resolveType(field))

                continue
            }

            for (const subField of field.subFields) {
                type.add(this.fieldResolver.resolveType(subField))
            }

            oneofs.push(
                new protobuf.OneOf(
                    field.key,
                    field.subFields.map((subField) => subField.key)
                )
            )
        }

        //// a one of only binds the fields already added to its type
        for (const oneof of oneofs) {
            type.add(oneof)
        }

        this.overrideSetupMethod(type)

        return type
    }

    private overrideSetupMethod(type: protobuf.Type): void {
        const setup = type.setup.bind(type)

        //// protobufjs drops the codecs on every added field and calls `setup` again on next use
        type.setup = () => {
            let codec = new Proto3RuntimeMessageCodec(type, this.absentValueStrategy)

            const installCodec = () => {
                type.encode = (value, writer) => codec.encode(value, writer)
                //// the override hands back the JS shape, not the `protobuf.Message` the signature promises
                type.decode = ((input: protobuf.Reader | Uint8Array, length?: number) =>
                    codec.decode(input, length)) as unknown as protobuf.Type['decode']
            }

            //// protobufjs's own `setup` overwrites `encode` and `decode` with its generated codecs
            const setupProtobufjs = () => {
                const isCodecDropped = !Object.hasOwn(type, 'encode')

                setup()

                if (isCodecDropped) {
                    codec = new Proto3RuntimeMessageCodec(type, this.absentValueStrategy)
                }

                installCodec()

                return type
            }

            installCodec()
            type.verify = (message) => setupProtobufjs().verify(message)
            type.fromObject = (object) => setupProtobufjs().fromObject(object)
            type.toObject = (message, options) =>
                setupProtobufjs().toObject(message, options)

            return type
        }
    }
}
