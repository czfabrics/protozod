import { RpcService } from '@czfabrics/zod-grpc'
import { handlers } from '../../dummy/handlers'
import { SHOP_FUNCTIONS } from '../../dummy/schemas'

export const makeShopService = function (service: { name: string; packageName: string }) {
    return RpcService.new(
        { name: service.name, packageName: service.packageName, with: [] },
        function () {
            this.newFunction(
                { name: 'GetProduct', ...SHOP_FUNCTIONS.GetProduct },
                async function (input) {
                    return handlers.GetProduct(input)
                }
            )

            this.newFunction(
                { name: 'ListProducts', ...SHOP_FUNCTIONS.ListProducts },
                async function (input) {
                    return handlers.ListProducts(input)
                }
            )

            this.newFunction(
                { name: 'CreateOrder', ...SHOP_FUNCTIONS.CreateOrder },
                async function (input) {
                    return handlers.CreateOrder(input)
                }
            )
        }
    )
}
