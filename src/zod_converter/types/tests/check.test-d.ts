import type { TypeDebuggingError } from '#core/types/type_debugging_error'
import type { CheckZodSchemaCompatibility } from '#zod_converter/types/check'
import { z } from 'zod'
import { describe, expectTypeOf, test } from 'vitest'

type Check<TSchema extends z.ZodType> = CheckZodSchemaCompatibility<'IN', TSchema>

describe('CheckZodSchemaCompatibility', () => {
    test('Testing that a repeated scalar or message is accepted', () => {
        const strings = z.object({ values: z.array(z.string()) })
        const rows = z.object({ rows: z.set(z.object({ cells: z.array(z.string()) })) })

        expectTypeOf<Check<typeof strings>>().toEqualTypeOf<typeof strings>()
        expectTypeOf<Check<typeof rows>>().toEqualTypeOf<typeof rows>()
    })

    test('Testing that a repeated element nested in another is rejected', () => {
        const arrayOfArray = z.object({ rows: z.array(z.array(z.string())) })
        const arrayOfSet = z.object({ rows: z.array(z.set(z.string())) })
        const setOfArray = z.object({ rows: z.set(z.array(z.string())) })
        const setOfSet = z.object({ rows: z.set(z.set(z.string())) })
        const arrayOfOptionalArray = z.object({
            rows: z.array(z.array(z.string()).optional()),
        })

        expectTypeOf<Check<typeof arrayOfArray>>().toExtend<TypeDebuggingError<string>>()
        expectTypeOf<Check<typeof arrayOfSet>>().toExtend<TypeDebuggingError<string>>()
        expectTypeOf<Check<typeof setOfArray>>().toExtend<TypeDebuggingError<string>>()
        expectTypeOf<Check<typeof setOfSet>>().toExtend<TypeDebuggingError<string>>()
        expectTypeOf<Check<typeof arrayOfOptionalArray>>().toExtend<
            TypeDebuggingError<string>
        >()
    })

    test('Testing that a map in a repeated element is rejected', () => {
        const setOfMap = z.object({ rows: z.set(z.record(z.string(), z.string())) })

        expectTypeOf<Check<typeof setOfMap>>().toExtend<TypeDebuggingError<string>>()
    })
})
