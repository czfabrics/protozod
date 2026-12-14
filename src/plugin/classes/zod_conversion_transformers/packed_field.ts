import { Proto3Packed } from '#plugin/types/global'
import { type ReadOnlyProto3MessageField } from '#proto3_definition/types/fields'
import type { ZodConversionContext } from '#zod_converter/types/conversion'
import type { ZodMessageFieldType } from '#zod_converter/types/messages'
import type { WithMaybeZodPassthrough } from '#zod_converter/types/passthroughs'
import type { ZodMessageFieldConversionTransformer } from '#zod_converter/types/transformers'

const UNPACKABLE_INNER_TYPES = ['string', 'bytes', 'message', 'imported_type']

export class ZodPackedFieldConversionTransformer implements ZodMessageFieldConversionTransformer {
    transform(
        _context: ZodConversionContext,
        _schema: WithMaybeZodPassthrough<ZodMessageFieldType>,
        protoDefinition: ReadOnlyProto3MessageField
    ): ReadOnlyProto3MessageField {
        const { type, extensions } = protoDefinition
        const isPackable =
            type.internalName === 'repeated' &&
            !UNPACKABLE_INNER_TYPES.includes(type.inner.internalName)

        //// ts-proto reads an unset `packed` as false once a field has any option
        if (!isPackable || extensions.length === 0) {
            return protoDefinition
        }

        return protoDefinition.clone({
            extensions: [...extensions, Proto3Packed.useExtension(true)],
        })
    }
}
