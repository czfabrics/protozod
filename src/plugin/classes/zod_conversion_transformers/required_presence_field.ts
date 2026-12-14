import { Proto3ValidateFieldAnnotation } from '#plugin/types/buf_validate'
import {
    Proto3MessageField,
    type ReadOnlyProto3MessageField,
} from '#proto3_definition/types/fields'
import { isZodSchemaOptional } from '#zod_converter/helpers/is_zod_schema_optional'
import type { ZodConversionContext } from '#zod_converter/types/conversion'
import type { ZodMessageFieldType } from '#zod_converter/types/messages'
import type { WithMaybeZodPassthrough } from '#zod_converter/types/passthroughs'
import type { ZodMessageFieldConversionTransformer } from '#zod_converter/types/transformers'

export class ZodRequiredPresenceFieldConversionTransformer implements ZodMessageFieldConversionTransformer {
    transform(
        _context: ZodConversionContext,
        schema: WithMaybeZodPassthrough<ZodMessageFieldType>,
        protoDefinition: ReadOnlyProto3MessageField
    ): ReadOnlyProto3MessageField {
        const isOptional = isZodSchemaOptional(schema)
        const hasPresence =
            protoDefinition.type.internalName === 'message' ||
            protoDefinition.type.internalName === 'imported_type'
        const isOneOfSubField = protoDefinition.optionalState === 'NOT_NEEDED'

        if (isOptional || !hasPresence || isOneOfSubField) {
            return protoDefinition
        }

        return Proto3MessageField.new({
            ...protoDefinition,
            extensions: [
                ...protoDefinition.extensions,
                Proto3ValidateFieldAnnotation.useExtension({ required: true }),
            ],
        })
    }
}
