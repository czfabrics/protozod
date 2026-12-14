import { README_CASES } from '#usage/helpers/tests/readme_cases'
import type { ReadmeCallSample } from '#usage/helpers/tests/readme_cases'
import {
    decodeDescriptorSet,
    getReferenceOutput,
    importTsProtoModule,
} from '#usage/helpers/tests/readme_cases_reference'
import type { TsProtoModule } from '#usage/helpers/tests/readme_cases_reference'
import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import { camelCase } from 'change-case'
import { createChannel, createClient, createServer } from 'nice-grpc'
import type { Channel, Server } from 'nice-grpc'
import { afterAll, beforeAll, describe, test } from 'vitest'

type ClientDefinition = Parameters<typeof createClient>[0]

type ClientMethod = (request: unknown) => Promise<unknown> | AsyncIterable<unknown>

const SERVED_CASES = README_CASES.filter((readmeCase) => readmeCase.calls.length > 0)

const getCallKey = function (call: ReadmeCallSample) {
    return `${call.serviceName}/${call.methodName}`
}

const collectResponses = async function (
    result: Promise<unknown> | AsyncIterable<unknown>
) {
    if (result instanceof Promise) {
        return [await result]
    }

    return Array.fromAsync(result)
}

describe.for(SERVED_CASES)('README case `$name`: served over gRPC', (readmeCase) => {
    const receivedRequests = new Map<string, unknown[]>()
    let server: Server
    let channel: Channel
    let tsProto: TsProtoModule

    const getHandler = function (call: ReadmeCallSample, isResponseStream: boolean) {
        const record = (request: unknown) => {
            receivedRequests.set(getCallKey(call), [
                ...(receivedRequests.get(getCallKey(call)) ?? []),
                request,
            ])
        }

        if (isResponseStream) {
            return async function* (request: unknown) {
                record(request)
                yield* call.handlerResponses
            }
        }

        return async (request: unknown) => {
            record(request)
            return call.handlerResponses[0]
        }
    }

    const getClientMethod = function (call: ReadmeCallSample): ClientMethod {
        const definition = tsProto[
            `${call.serviceName.split('.').at(-1)}Definition`
        ] as ClientDefinition
        const client = createClient(definition, channel) as Record<string, ClientMethod>

        return client[camelCase(call.methodName)]!
    }

    beforeAll(async () => {
        const runtime = zodToRuntime(readmeCase.raw)

        server = createServer().use(runtime.validation)

        for (const [serviceName, definition] of Object.entries(runtime.services)) {
            const implementation = Object.fromEntries(
                readmeCase.calls
                    .filter((call) => call.serviceName === serviceName)
                    .map((call) => [
                        call.methodName,
                        getHandler(call, definition[call.methodName]!.responseStream),
                    ])
            )

            server.add(definition, implementation)
        }

        const port = await server.listen('127.0.0.1:0')
        const fileName = decodeDescriptorSet(runtime.protoset).at(-1)!.name

        channel = createChannel(`127.0.0.1:${port}`)
        tsProto = await importTsProtoModule(
            getReferenceOutput('server', readmeCase, fileName)
        )
    })

    afterAll(async () => {
        channel.close()
        await server.shutdown()
    })

    test.for(readmeCase.calls)(
        'Testing that a ts-proto client calling `$serviceName/$methodName` is decoded, validated and answered',
        async (call, { expect }) => {
            receivedRequests.delete(getCallKey(call))

            const responses = await collectResponses(getClientMethod(call)(call.request))
            const received = (receivedRequests.get(getCallKey(call)) ?? []) as object[]

            expect(received.map((request) => ({ ...request }))).toStrictEqual([
                call.receivedRequest,
            ])
            expect(responses).toEqual(call.responses)
        }
    )
})
