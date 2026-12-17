import { create, fromBinary, toBinary, type DescMessage } from '@bufbuild/protobuf'
import * as shop from './.gen/protobuf-es/shop_pb'
import { makeBenchCodec, withNumericStatus, type Codec } from './shared'

const codec = function (
    schema: DescMessage,
    prepare: (value: unknown) => unknown = (value) => value
): Codec {
    return {
        encode: (value) => toBinary(schema, create(schema, prepare(value) as never)),
        decode: (bytes) => fromBinary(schema, bytes),
    }
}

export const benchCodec = makeBenchCodec({
    GetProduct: {
        request: codec(shop.GetProductInputSchema),
        response: codec(shop.GetProductOutputSchema),
    },
    ListProducts: {
        request: codec(shop.ListProductsInputSchema),
        response: codec(shop.ListProductsOutputSchema),
    },
    CreateOrder: {
        request: codec(shop.CreateOrderInputSchema),
        response: codec(shop.CreateOrderOutputSchema, withNumericStatus),
    },
})
