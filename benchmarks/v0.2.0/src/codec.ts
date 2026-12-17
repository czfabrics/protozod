import type { BenchCodec, BenchMethod } from '../../lib/bench_codec'
import { REQUEST_FIXTURES } from '../../dummy/fixtures'
import { handlers } from '../../dummy/handlers'
import { getShopServices, SHOP_FUNCTION_NAMES } from '../../dummy/schemas'
import { findServiceDefinitions } from './definitions'

const service = getShopServices(1)[0]!
const definition = findServiceDefinitions()[service.fullName]!

const getMethod = function (name: (typeof SHOP_FUNCTION_NAMES)[number]): BenchMethod {
    const { requestType, responseType } = Object.values(definition.methods).find(
        (method) => method.name === name
    )!

    return {
        requestSerialize: (value) =>
            requestType.encode(requestType.fromPartial!(value)).finish(),
        requestDeserialize: (bytes) => requestType.decode(bytes),
        responseSerialize: (value) =>
            responseType.encode(responseType.fromPartial!(value)).finish(),
        responseDeserialize: (bytes) => responseType.decode(bytes),
        validateRequest: (value) => value,
        validateResponse: (value) => value,
        handle: (request) => handlers[name](request as never),
    }
}

export const benchCodec: BenchCodec = {
    transport: 'grpc',
    servicePath: service.fullName,
    validates: false,
    methods: Object.fromEntries(
        SHOP_FUNCTION_NAMES.map((name) => [name, getMethod(name)])
    ),
    requests: REQUEST_FIXTURES,
}
