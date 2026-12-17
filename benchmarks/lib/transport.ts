import grpc from '@grpc/grpc-js'
import http from 'node:http'
import type { BenchTransport } from './bench_codec.ts'

export type Caller = {
    call(path: string, request: Buffer): Promise<Buffer>
    close(): void
}

const createGrpcCaller = function (address: string): Caller {
    const client = new grpc.Client(address, grpc.credentials.createInsecure(), {
        'grpc.use_local_subchannel_pool': 1,
        'grpc.max_receive_message_length': 64 * 1024 * 1024,
    })

    return {
        call(path, request) {
            return new Promise((resolve, reject) => {
                client.makeUnaryRequest(
                    path,
                    (value: Buffer) => value,
                    (value: Buffer) => value,
                    request,
                    (error, response) => (error ? reject(error) : resolve(response!))
                )
            })
        },
        close() {
            client.close()
        },
    }
}

const createHttpCaller = function (address: string): Caller {
    const [host, port] = address.split(':')
    const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity })

    return {
        call(path, request) {
            return new Promise((resolve, reject) => {
                const outgoing = http.request(
                    {
                        agent,
                        host,
                        port,
                        path,
                        method: 'POST',
                        headers: {
                            'content-type': 'application/json',
                            'content-length': request.length,
                        },
                    },
                    (response) => {
                        const chunks: Buffer[] = []

                        response.on('data', (chunk: Buffer) => chunks.push(chunk))
                        response.on('error', reject)
                        response.on('end', () => {
                            const body = Buffer.concat(chunks)

                            if (response.statusCode === 200) {
                                resolve(body)
                            } else {
                                reject(new Error(`HTTP ${response.statusCode}: ${body}`))
                            }
                        })
                    }
                )

                outgoing.on('error', reject)
                outgoing.end(request)
            })
        },
        close() {
            agent.destroy()
        },
    }
}

export const createCaller = function (
    transport: BenchTransport,
    address: string
): Caller {
    return transport === 'grpc' ? createGrpcCaller(address) : createHttpCaller(address)
}
