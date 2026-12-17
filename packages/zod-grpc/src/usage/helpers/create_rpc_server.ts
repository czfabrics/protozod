import type { ChannelOptions } from '@grpc/grpc-js'
import { createServer, type Server } from 'nice-grpc'

export const createRpcServer = function (options?: ChannelOptions): Server {
    return createServer({ 'grpc.enable_channelz': 0, ...options })
}
