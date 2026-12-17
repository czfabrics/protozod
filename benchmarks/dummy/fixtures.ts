import type { ShopFunctionName } from './schemas'

export const REQUEST_FIXTURES: Record<ShopFunctionName, unknown> = {
    GetProduct: { id: 'p-42' },
    ListProducts: { page: 1, pageSize: 100 },
    CreateOrder: {
        customerId: 'c-1234',
        items: Array.from({ length: 10 }, (_, index) => ({
            productId: `p-${index * 11}`,
            quantity: index + 1,
        })),
        shippingAddress: {
            street: '1 rue de la Paix',
            city: 'Paris',
            zipCode: '75002',
            country: 'FR',
        },
        note: 'Leave at the door',
    },
}
