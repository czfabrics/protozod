import { startServerProbe } from '../../lib/server_probe'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import type { AddressInfo } from 'node:net'
import { getServiceCopies, getShopServices } from '../../dummy/schemas'
import { addShopService } from './app'

const probe = startServerProbe()

const app = new Hono()

for (const service of getShopServices(getServiceCopies())) {
    addShopService(app, service)
}

probe.markServicesReady()

const [hostname, port] = (process.env.BENCH_ADDRESS ?? '127.0.0.1:0').split(':')

serve({ fetch: app.fetch, hostname, port: Number(port) }, (info: AddressInfo) =>
    probe.reportListening(info.port)
)
