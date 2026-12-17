import type { BenchCodec, BenchMethod } from '../../lib/bench_codec'
import { safeParse, type $ZodType } from 'zod/v4/core'
import { REQUEST_FIXTURES } from '../../dummy/fixtures'
import { handlers } from '../../dummy/handlers'
import { getShopServices, SHOP_FUNCTION_NAMES, SHOP_FUNCTIONS } from '../../dummy/schemas'

const service = getShopServices(1)[0]!
const encoder = new TextEncoder()
const decoder = new TextDecoder()

const parse = function (schema: $ZodType, value: unknown): unknown {
    const result = safeParse(schema, value)

    if (!result.success) {
        throw result.error
    }

    return result.data
}

const serialize = (value: unknown) => encoder.encode(JSON.stringify(value))
const deserialize = (bytes: Uint8Array) => JSON.parse(decoder.decode(bytes)) as unknown

const getMethod = function (name: (typeof SHOP_FUNCTION_NAMES)[number]): BenchMethod {
    const { input, output } = SHOP_FUNCTIONS[name]

    return {
        requestSerialize: serialize,
        requestDeserialize: deserialize,
        responseSerialize: serialize,
        responseDeserialize: deserialize,
        validateRequest: (value) => parse(input, value),
        validateResponse: (value) => parse(output, value),
        handle: (request) => handlers[name](request as never),
    }
}

export const benchCodec: BenchCodec = {
    transport: 'http',
    servicePath: service.fullName,
    validates: true,
    methods: Object.fromEntries(
        SHOP_FUNCTION_NAMES.map((name) => [name, getMethod(name)])
    ),
    requests: REQUEST_FIXTURES,
}
