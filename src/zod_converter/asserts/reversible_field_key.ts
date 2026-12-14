import { getJsonName } from '#proto3_protoset/helpers/get_json_name'
import { SchemaError } from '#zod_converter/types/error'
import { camelCase, snakeCase } from 'change-case'
import type { SomeType } from 'zod/v4/core'

export const assertsReversibleFieldKey = function (key: string, schema: SomeType): void {
    const protoKey = snakeCase(key)
    const decodedKey = camelCase(protoKey)

    if (decodedKey !== key) {
        throw SchemaError.new(
            `The key "${key}" should be camelCase: its proto field "${protoKey}" decodes back to "${decodedKey}"`,
            schema,
            'assertsReversibleFieldKey'
        )
    }

    const jsonName = getJsonName(protoKey)

    if (jsonName !== key) {
        throw SchemaError.new(
            `The key "${key}" should be "${jsonName}": its proto field "${protoKey}" has the JSON name "${jsonName}"`,
            schema,
            'assertsReversibleFieldKey'
        )
    }
}
