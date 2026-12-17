import { startServerProbe } from '../../lib/server_probe'
import { createRpcServer, RpcServer } from '@czfabrics/zod-grpc'
import { getServiceCopies, getShopServices } from '../../dummy/schemas'
import { makeShopService } from './shop_service'

const run = async function () {
    const probe = startServerProbe()

    const rpcServer = new RpcServer(createRpcServer())

    for (const service of getShopServices(getServiceCopies())) {
        const ShopService = makeShopService(service)

        rpcServer.addService(new ShopService())
    }

    rpcServer.loadServices()

    probe.markServicesReady()

    const port = await rpcServer.server.listen(process.env.BENCH_ADDRESS ?? '127.0.0.1:0')

    probe.reportListening(port)
}

run().catch((error) => {
    console.error(error)
    process.exit(1)
})
