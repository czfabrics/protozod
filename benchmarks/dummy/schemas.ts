import z from 'zod'

export const OrderStatusSchema = z.enum([
    'PENDING',
    'PAID',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
])

// zod-to-proto 0.2.0 emits undefined message names when one schema is shared across rpc functions.
const makeProductSchema = function () {
    return z.object({
        id: z.string(),
        name: z.string(),
        description: z.string(),
        priceCents: z.int(),
        currency: z.string(),
        tags: z.array(z.string()),
        stock: z.int(),
        active: z.boolean(),
        rating: z.number(),
    })
}

export const ProductSchema = makeProductSchema()

export const GetProductInputSchema = z.object({
    id: z.string(),
})

export const GetProductOutputSchema = z.object({
    product: ProductSchema,
})

export const ListProductsInputSchema = z.object({
    page: z.int(),
    pageSize: z.int(),
    category: z.string().optional(),
})

export const ListProductsOutputSchema = z.object({
    products: z.array(makeProductSchema()),
    total: z.int(),
})

export const AddressSchema = z.object({
    street: z.string(),
    city: z.string(),
    zipCode: z.string(),
    country: z.string(),
})

export const CreateOrderInputSchema = z.object({
    customerId: z.string(),
    items: z.array(
        z.object({
            productId: z.string(),
            quantity: z.int(),
        })
    ),
    shippingAddress: AddressSchema,
    note: z.string().optional(),
})

export const OrderSchema = z.object({
    id: z.string(),
    customerId: z.string(),
    status: OrderStatusSchema,
    items: z.array(
        z.object({
            productId: z.string(),
            quantity: z.int(),
            unitPriceCents: z.int(),
        })
    ),
    shippingAddress: AddressSchema,
    totalCents: z.int(),
    createdAt: z.string(),
})

export const SHOP_FUNCTIONS = {
    GetProduct: {
        input: GetProductInputSchema,
        output: GetProductOutputSchema,
        http: { method: 'get' },
    },
    ListProducts: {
        input: ListProductsInputSchema,
        output: ListProductsOutputSchema,
        http: { method: 'get' },
    },
    CreateOrder: {
        input: CreateOrderInputSchema,
        output: OrderSchema,
        http: { method: 'post' },
    },
} as const

export type ShopFunctionName = keyof typeof SHOP_FUNCTIONS

export const SHOP_FUNCTION_NAMES = Object.keys(SHOP_FUNCTIONS) as ShopFunctionName[]

export const getShopServices = function (copies: number) {
    return Array.from({ length: copies }, (_, index) => ({
        name: 'ShopService',
        packageName: `services.shop${index + 1}.v1`,
        fullName: `services.shop${index + 1}.v1.ShopService`,
    }))
}

export const getServiceCopies = function (): number {
    return Number(process.env.BENCH_SERVICE_COPIES ?? '1')
}
