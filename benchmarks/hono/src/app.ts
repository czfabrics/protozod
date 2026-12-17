import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { safeParse } from 'zod/v4/core'
import { handlers } from '../../dummy/handlers'
import { SHOP_FUNCTION_NAMES, SHOP_FUNCTIONS } from '../../dummy/schemas'

export const addShopService = function (app: Hono, service: { fullName: string }) {
    for (const name of SHOP_FUNCTION_NAMES) {
        const { input, output } = SHOP_FUNCTIONS[name]

        app.post(`/${service.fullName}/${name}`, zValidator('json', input), (c) => {
            const result = safeParse(output, handlers[name](c.req.valid('json') as never))

            return result.success
                ? c.json(result.data)
                : c.json({ error: result.error.issues }, 500)
        })
    }
}
