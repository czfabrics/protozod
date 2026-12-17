import { PbfReader, PbfWriter } from 'pbf'
import * as shop from './.gen/pbf/shop_pbf'
import { makeBenchCodec, withNumericStatus, type Codec } from './shared'

const codec = function (
    read: (pbf: PbfReader) => unknown,
    write: (value: never, pbf: PbfWriter) => void,
    prepare: (value: unknown) => unknown = (value) => value
): Codec {
    return {
        encode(value) {
            const pbf = new PbfWriter()

            write(prepare(value) as never, pbf)

            return pbf.finish()
        },
        decode: (bytes) => read(new PbfReader(bytes)),
    }
}

export const benchCodec = makeBenchCodec({
    GetProduct: {
        request: codec(shop.readGetProductInput, shop.writeGetProductInput),
        response: codec(shop.readGetProductOutput, shop.writeGetProductOutput),
    },
    ListProducts: {
        request: codec(shop.readListProductsInput, shop.writeListProductsInput),
        response: codec(shop.readListProductsOutput, shop.writeListProductsOutput),
    },
    CreateOrder: {
        request: codec(shop.readCreateOrderInput, shop.writeCreateOrderInput),
        response: codec(
            shop.readCreateOrderOutput,
            shop.writeCreateOrderOutput,
            withNumericStatus
        ),
    },
})
