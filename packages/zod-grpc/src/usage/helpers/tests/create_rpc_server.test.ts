import { createRpcServer } from '#usage/helpers/create_rpc_server'
import { createServer } from 'nice-grpc'
import { describe, test, vi } from 'vitest'

vi.mock('nice-grpc', async (importOriginal) => {
    const original = await importOriginal<typeof import('nice-grpc')>()

    return { ...original, createServer: vi.fn(original.createServer) }
})

describe('createRpcServer', () => {
    test('disables channelz by default', ({ expect }) => {
        createRpcServer()

        expect(createServer).toHaveBeenLastCalledWith({ 'grpc.enable_channelz': 0 })
    })

    test('passes the given options, which can enable channelz again', ({ expect }) => {
        createRpcServer({ 'grpc.enable_channelz': 1, 'grpc.max_concurrent_streams': 10 })

        expect(createServer).toHaveBeenLastCalledWith({
            'grpc.enable_channelz': 1,
            'grpc.max_concurrent_streams': 10,
        })
    })
})
