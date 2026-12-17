export type BenchMethod = {
    requestSerialize(value: unknown): Uint8Array
    requestDeserialize(bytes: Uint8Array): unknown
    responseSerialize(value: unknown): Uint8Array
    responseDeserialize(bytes: Uint8Array): unknown
    validateRequest(value: unknown): unknown
    validateResponse(value: unknown): unknown
    handle(request: unknown): unknown
}

export type BenchTransport = 'grpc' | 'http'

export type BenchCodec = {
    transport: BenchTransport
    servicePath: string
    validates: boolean
    methods: Record<string, BenchMethod>
    requests: Record<string, unknown>
}
