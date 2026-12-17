import type { BenchCodec, BenchMethod } from '../../lib/bench_codec'
import { RpcServer, zodToRuntime } from '@czfabrics/zod-grpc'
import { createServer } from 'nice-grpc'
import { safeParse, type $ZodType } from 'zod/v4/core'
import { REQUEST_FIXTURES } from '../../dummy/fixtures'
import { handlers } from '../../dummy/handlers'
import { getShopServices, SHOP_FUNCTION_NAMES, SHOP_FUNCTIONS } from '../../dummy/schemas'
import { makeShopService } from './shop_service'

const service = getShopServices(1)[0]!
const rpcServer = new RpcServer(createServer())
const ShopService = makeShopService(service)

rpcServer.addService(new ShopService())

const runtime = zodToRuntime(rpcServer.intoRawFiles()[0]!)
const definition = runtime.services[service.fullName]!

const parse = function (schema: $ZodType, value: unknown): unknown {
    const result = safeParse(schema, value)

    if (!result.success) {
        throw result.error
    }

    return result.data
}

const getMethod = function (name: (typeof SHOP_FUNCTION_NAMES)[number]): BenchMethod {
    const method = definition[name]!
    const { input, output } = SHOP_FUNCTIONS[name]

    return {
        requestSerialize: (value) => method.requestSerialize(value),
        requestDeserialize: (bytes) => method.requestDeserialize(Buffer.from(bytes)),
        responseSerialize: (value) => method.responseSerialize(value),
        responseDeserialize: (bytes) => method.responseDeserialize(Buffer.from(bytes)),
        validateRequest: (value) => parse(input, value),
        validateResponse: (value) => parse(output, value),
        handle: (request) => handlers[name](request as never),
    }
}

export const benchCodec: BenchCodec = {
    transport: 'grpc',
    servicePath: service.fullName,
    validates: true,
    methods: Object.fromEntries(
        SHOP_FUNCTION_NAMES.map((name) => [name, getMethod(name)])
    ),
    requests: REQUEST_FIXTURES,
}
