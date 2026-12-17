import { createRequire } from 'node:module'
import path from 'node:path'
import type { BenchCodec } from './bench_codec.ts'
import { median } from './stats.ts'

export type MicroResult = {
    validates: boolean
    methods: Record<
        string,
        {
            requestBytes: number
            responseBytes: number
            nsPerOp: Record<string, number | null>
        }
    >
}

const SAMPLES = 5

let sink: unknown

const measure = function (fn: () => unknown, budgetMs: number): number {
    const warmupEnd = performance.now() + budgetMs * 0.3

    while (performance.now() < warmupEnd) {
        sink = fn()
    }

    const samples: number[] = []

    for (let sample = 0; sample < SAMPLES; sample++) {
        let operations = 0
        const start = performance.now()

        while (performance.now() - start < budgetMs / SAMPLES) {
            for (let index = 0; index < 32; index++) {
                sink = fn()
            }

            operations += 32
        }

        samples.push(((performance.now() - start) * 1e6) / operations)
    }

    return median(samples)
}

const [codecPath, budget] = process.argv.slice(2)
const budgetMs = Number(budget ?? '1000')
const { benchCodec } = createRequire(import.meta.url)(path.resolve(codecPath!)) as {
    benchCodec: BenchCodec
}

const result: MicroResult = { validates: benchCodec.validates, methods: {} }

for (const [name, method] of Object.entries(benchCodec.methods)) {
    const request = benchCodec.requests[name]
    const requestBytes = method.requestSerialize(request)
    const decodedRequest = method.requestDeserialize(requestBytes)
    const serverRequest = method.validateRequest(decodedRequest)
    const rawResponse = method.handle(serverRequest)
    const serverResponse = method.validateResponse(rawResponse)
    const responseBytes = method.responseSerialize(serverResponse)
    const validated = (fn: () => unknown) =>
        benchCodec.validates ? measure(fn, budgetMs) : null

    result.methods[name] = {
        requestBytes: requestBytes.length,
        responseBytes: responseBytes.length,
        nsPerOp: {
            clientEncodeRequest: measure(
                () => method.requestSerialize(request),
                budgetMs
            ),
            serverDecodeRequest: measure(
                () => method.requestDeserialize(requestBytes),
                budgetMs
            ),
            serverValidateRequest: validated(() =>
                method.validateRequest(decodedRequest)
            ),
            serverValidateResponse: validated(() => method.validateResponse(rawResponse)),
            serverEncodeResponse: measure(
                () => method.responseSerialize(serverResponse),
                budgetMs
            ),
            clientDecodeResponse: measure(
                () => method.responseDeserialize(responseBytes),
                budgetMs
            ),
            serverPipeline: measure(
                () =>
                    method.responseSerialize(
                        method.validateResponse(
                            method.handle(
                                method.validateRequest(
                                    method.requestDeserialize(requestBytes)
                                )
                            )
                        )
                    ),
                budgetMs
            ),
        },
    }
}

void sink

process.stdout.write(JSON.stringify(result))
