import type { ZodConversionContext } from '#zod_converter/types/conversion'
import { SchemaError } from '#zod_converter/types/error'
import {
    ZodMessageOneOfValueType,
    ZodMessageOneOfValueTypeTuple,
} from '#zod_converter/types/messages'
import type { WithMaybeZodPassthrough } from '#zod_converter/types/passthroughs'
import type { SomeType } from 'zod/v4/core'

type AssertsZodMessageOneOfValueTypeFn = (
    context: ZodConversionContext,
    schema: SomeType
) => asserts schema is WithMaybeZodPassthrough<ZodMessageOneOfValueType>

export const assertsZodMessageOneOfValueType: AssertsZodMessageOneOfValueTypeFn =
    function (
        context: ZodConversionContext,
        schema: SomeType
    ): asserts schema is WithMaybeZodPassthrough<ZodMessageOneOfValueType> {
        if (!ZodMessageOneOfValueType.is(context, schema)) {
            const validZodTypes = ZodMessageOneOfValueTypeTuple.get()

            throw SchemaError.new(
                `The schema type should be one of: [${validZodTypes.join(', ')}]`,
                schema,
                'assertsZodMessageOneOfValueType'
            )
        }
    }
