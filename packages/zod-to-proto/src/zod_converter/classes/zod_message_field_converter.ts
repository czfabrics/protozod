import {
    Proto3MessageField,
    Proto3MessageOneOfFieldSubField,
    ReadOnlyProto3MessageField,
    ReadOnlyProto3MessageOneOfFieldSubField,
    type Proto3OptionalState,
} from '#proto3_definition/types/fields'
import type { ReadOnlyProto3Message } from '#proto3_definition/types/messages'
import { assertsReversibleFieldKey } from '#zod_converter/asserts/reversible_field_key'
import { ZodMessageFieldTypeConverter } from '#zod_converter/classes/zod_message_field_type_converter'
import { getZodSchemaComments } from '#zod_converter/helpers/get_zod_schema_comments'
import { isZodSchemaOptional } from '#zod_converter/helpers/is_zod_schema_optional'
import type { ZodConversionContext } from '#zod_converter/types/conversion'
import type { ZodMessageFieldType } from '#zod_converter/types/messages'
import {
    WithMaybeZodPassthrough,
    ZodPassthroughType,
} from '#zod_converter/types/passthroughs'
import type {
    ConversionReuseStrategies,
    TransformationReuseStrategies,
} from '#zod_converter/types/reuse_strategy'
import { ZodConversionTransformers } from '#zod_converter/types/transformers'
import { snakeCase } from 'change-case'

export class ZodMessageFieldConverter {
    public constructor(
        private readonly context: ZodConversionContext,
        private readonly message: ReadOnlyProto3Message,
        private readonly conversionReuseStrategies: ConversionReuseStrategies,
        private readonly transformers: ZodConversionTransformers,
        private readonly transformationReuseStrategies: TransformationReuseStrategies
    ) {}

    public convert(
        key: string,
        rootSchema: WithMaybeZodPassthrough<ZodMessageFieldType>,
        optionalKeywordState?: 'PRESENT' | 'NONE'
    ): Proto3MessageField
    public convert(
        key: string,
        rootSchema: WithMaybeZodPassthrough<ZodMessageFieldType>,
        optionalKeywordState: 'NOT_NEEDED'
    ): Proto3MessageOneOfFieldSubField
    public convert(
        key: string,
        rootSchema: WithMaybeZodPassthrough<ZodMessageFieldType>,
        optionalState?: Proto3OptionalState
    ): ReadOnlyProto3MessageField | ReadOnlyProto3MessageOneOfFieldSubField {
        assertsReversibleFieldKey(key, rootSchema)

        const deepSchema = ZodPassthroughType.pass(this.context.direction, rootSchema)

        const converter = new ZodMessageFieldTypeConverter(
            this.context,
            this.conversionReuseStrategies,
            this.transformers,
            this.transformationReuseStrategies
        )

        const index = this.message.getNextIndex()
        const type = converter.convert(key, deepSchema)

        const isDynamicSize =
            type.internalName === 'map' || type.internalName === 'repeated'

        optionalState ??=
            isZodSchemaOptional(rootSchema) && !isDynamicSize ? 'PRESENT' : 'NONE'

        const field = Proto3MessageField.new({
            index,
            key: snakeCase(key),
            optionalState: optionalState,
            type,
            extensions: [],
            comments: getZodSchemaComments(this.context, rootSchema),
        })

        const transformerInstances = ZodConversionTransformers.intoInstances(
            this.transformers,
            this.transformationReuseStrategies
        )

        const updatedField = transformerInstances.messageField.reduce(
            (field, transformer) => {
                return transformer.transform(this.context, rootSchema, field)
            },
            field
        )

        return updatedField
    }
}
