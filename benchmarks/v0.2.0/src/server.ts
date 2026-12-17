import { startServerProbe } from '../../lib/server_probe'
import { createServer, type TsProtoServiceDefinition } from 'nice-grpc'
import { ServerReflection, ServerReflectionService } from 'nice-grpc-server-reflection'
import fs from 'fs'
import path from 'path'
import { handlers } from '../../dummy/handlers'
import {
    getServiceCopies,
    getShopServices,
    SHOP_FUNCTION_NAMES,
} from '../../dummy/schemas'
import { findServiceDefinitions } from './definitions'

const run = async function () {
    const probe = startServerProbe()

    const server = createServer()
    const definitions = findServiceDefinitions()
    const services = getShopServices(getServiceCopies())

    const protoset = await fs.promises.readFile(
        path.resolve(process.env.BENCH_PROTOSET_PATH!)
    )

    server.add(
        ServerReflectionService,
        ServerReflection(
            protoset,
            services.map(({ fullName }) => fullName)
        )
    )

    for (const service of services) {
        const definition: TsProtoServiceDefinition = definitions[service.fullName]!
        const implementation = Object.fromEntries(
            SHOP_FUNCTION_NAMES.map((name) => [
                name.replace(/^[A-Z]/, (character) => character.toLowerCase()),
                async (input: never) => handlers[name](input),
            ])
        )

        server.add(definition, implementation as never)
    }

    probe.markServicesReady()

    const port = await server.listen(process.env.BENCH_ADDRESS ?? '127.0.0.1:0')

    probe.reportListening(port)
}

run().catch((error) => {
    console.error(error)
    process.exit(1)
})
