import type z from 'zod'
import type {
    CreateOrderInputSchema,
    GetProductInputSchema,
    GetProductOutputSchema,
    ListProductsInputSchema,
    ListProductsOutputSchema,
    OrderSchema,
    ProductSchema,
} from './schemas'

type Product = z.output<typeof ProductSchema>

const CATALOG: Product[] = Array.from({ length: 1000 }, (_, index) => ({
    id: `p-${index}`,
    name: `Product number ${index}`,
    description: `A fairly long description for product ${index}, written to give the payload a realistic size on the wire.`,
    priceCents: 100 + ((index * 37) % 10_000),
    currency: ['EUR', 'USD', 'GBP'][index % 3]!,
    tags: ['catalog', `group-${index % 10}`, index % 2 === 0 ? 'even' : 'odd'],
    stock: (index * 13) % 500,
    active: index % 7 !== 0,
    rating: Math.round(((index * 7) % 50) + 1) / 10,
}))

const CATALOG_BY_ID = new Map(CATALOG.map((product) => [product.id, product]))

const FIXED_CREATED_AT = '2026-01-01T00:00:00.000Z'

export const handlers = {
    GetProduct(
        input: Partial<z.output<typeof GetProductInputSchema>>
    ): z.output<typeof GetProductOutputSchema> {
        return { product: CATALOG_BY_ID.get(input.id ?? '') ?? CATALOG[0]! }
    },
    ListProducts(
        input: Partial<z.output<typeof ListProductsInputSchema>>
    ): z.output<typeof ListProductsOutputSchema> {
        const pageSize = Math.min(input.pageSize ?? 20, 200)
        const start = ((input.page ?? 1) - 1) * pageSize

        return { products: CATALOG.slice(start, start + pageSize), total: CATALOG.length }
    },
    CreateOrder(
        input: z.output<typeof CreateOrderInputSchema>
    ): z.output<typeof OrderSchema> {
        const items = input.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPriceCents: CATALOG_BY_ID.get(item.productId)?.priceCents ?? 0,
        }))

        return {
            id: `o-${input.customerId}`,
            customerId: input.customerId,
            status: 'PENDING',
            items,
            shippingAddress: input.shippingAddress,
            totalCents: items.reduce(
                (total, item) => total + item.quantity * item.unitPriceCents,
                0
            ),
            createdAt: FIXED_CREATED_AT,
        }
    },
}
