import type { BenchCodec, BenchMethod } from '../../lib/bench_codec'
import { REQUEST_FIXTURES } from '../../dummy/fixtures'
import { handlers } from '../../dummy/handlers'
import {
    getShopServices,
    SHOP_FUNCTION_NAMES,
    type ShopFunctionName,
} from '../../dummy/schemas'

export type Codec = {
    encode(value: unknown): Uint8Array
    decode(bytes: Uint8Array): unknown
}

export const STATUS_VALUES: Record<string, number> = {
    PENDING: 0,
    PAID: 1,
    SHIPPED: 2,
    DELIVERED: 3,
    CANCELLED: 4,
}

export const withNumericStatus = (value: unknown) => ({
    ...(value as { status: string }),
    status: STATUS_VALUES[(value as { status: string }).status],
})

export const makeBenchCodec = function (
    codecs: Record<ShopFunctionName, { request: Codec; response: Codec }>
): BenchCodec {
    const getMethod = function (name: ShopFunctionName): BenchMethod {
        const { request, response } = codecs[name]

        return {
            requestSerialize: request.encode,
            requestDeserialize: request.decode,
            responseSerialize: response.encode,
            responseDeserialize: response.decode,
            validateRequest: (value) => value,
            validateResponse: (value) => value,
            handle: (input) => handlers[name](input as never),
        }
    }

    return {
        transport: 'grpc',
        servicePath: getShopServices(1)[0]!.fullName,
        validates: false,
        methods: Object.fromEntries(
            SHOP_FUNCTION_NAMES.map((name) => [name, getMethod(name)])
        ),
        requests: REQUEST_FIXTURES,
    }
}
