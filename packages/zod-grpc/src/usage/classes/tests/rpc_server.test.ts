import { Proto3ProtosetResolver } from '#proto3_protoset/classes/proto3_protoset_resolver'
import { RpcServer } from '#usage/classes/rpc_server'
import { RpcService } from '#usage/classes/rpc_service'
import type { RpcMiddleware } from '#usage/types/rpc_middleware'
import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import { zodToProto } from '@czfabrics/zod-to-proto'
import {
    createChannel,
    createClient,
    createServer,
    Metadata,
    ServerError,
    Status,
} from 'nice-grpc'
import type { Channel } from 'nice-grpc'
import { ServerReflectionService } from 'nice-grpc-server-reflection'
import { ServerReflectionRequest } from 'nice-grpc-server-reflection/lib/proto/grpc/reflection/v1/reflection_pb'
import type { ServerReflectionResponse } from 'nice-grpc-server-reflection/lib/proto/grpc/reflection/v1/reflection_pb'
import { afterAll, beforeAll, describe, test, vi } from 'vitest'
import { z } from 'zod'

type ClientMethod = (request: object) => Promise<unknown>
type ClientStreamMethod = (request: object) => AsyncIterable<unknown>

const callUuidMiddleware: RpcMiddleware<{}, { callUuid: string }> = async function* (
    call,
    context
) {
    return yield* call.next(call.request, { ...context, callUuid: 'call-uuid' })
}

const authMiddleware: RpcMiddleware<{ callUuid: string }, { user: string }> =
    async function* (call, context) {
        const user = context.metadata.get('user')

        if (user === undefined) {
            throw new ServerError(Status.UNAUTHENTICATED, 'Missing user')
        }

        return yield* call.next(call.request, { ...context, user })
    }

const AppRpcService = RpcService.withContext<{ callUuid: string }>()

const UserService = AppRpcService.new(
    {
        name: 'UserService',
        packageName: 'services.user.v1',
        description: 'Manages users',
        with: [authMiddleware],
    },
    function () {
        this.newFunction(
            {
                name: 'GetUser',
                description: 'Returns one user',
                input: z.object({ id: z.string().transform(Number) }),
                output: z.object({
                    id: z.int(),
                    owner: z.string(),
                    callUuid: z.string(),
                }),
                http: { method: 'get', suffixPath: 'user' },
            },
            async function (input, context) {
                return { id: input.id, owner: context.user, callUuid: context.callUuid }
            }
        )

        this.newFunction(
            {
                name: 'WhoAmI',
                output: z.object({ user: z.string() }),
                http: { method: 'post' },
            },
            function (context) {
                return { user: context.user }
            }
        )

        this.newFunction(
            {
                name: 'CountUp',
                input: z.object({ to: z.int().min(1) }),
                output: z.object({ value: z.int() }),
                outStream: true,
            },
            async function* (input) {
                for (let value = 1; value <= input.to; value++) {
                    yield { value }
                }
            }
        )
    }
)

const HealthService = RpcService.new(
    { name: 'HealthService', packageName: 'services.health.v1', with: [] },
    function () {
        this.newFunction({ name: 'Check' }, function () {
            return {}
        })
    }
)

describe('RpcServer', () => {
    const rpcServer = new RpcServer(createServer().use(callUuidMiddleware))
    let channel: Channel

    const getClient = function (serviceFullName: string, user?: string) {
        const raw = rpcServer
            .intoRawFiles()
            .find(({ services }) =>
                services.some(({ name }) => serviceFullName.endsWith(`.${name}`))
            )!
        const definition = zodToRuntime(raw).services[serviceFullName]!

        return createClient(definition, channel, {
            '*': { metadata: user === undefined ? undefined : Metadata({ user }) },
        }) as unknown as {
            GetUser: ClientMethod
            WhoAmI: ClientMethod
            CountUp: ClientStreamMethod
            Check: ClientMethod
        }
    }

    beforeAll(async () => {
        rpcServer.addService(new UserService())
        rpcServer.addService(new HealthService())
        rpcServer.loadServices()

        const port = await rpcServer.server.listen('127.0.0.1:0')

        channel = createChannel(`127.0.0.1:${port}`)
    })

    afterAll(async () => {
        channel.close()
        await rpcServer.server.shutdown()
    })

    test('Testing that services are grouped into one raw file per package', ({
        expect,
    }) => {
        expect(
            rpcServer.intoRawFiles().map(({ packageName, services }) => ({
                packageName,
                services: services.map(({ name }) => name),
            }))
        ).toStrictEqual([
            { packageName: 'services.user.v1', services: ['UserService'] },
            { packageName: 'services.health.v1', services: ['HealthService'] },
        ])
    })

    test('Testing that the http routes and descriptions are written into the proto file', ({
        expect,
    }) => {
        const content = zodToProto(rpcServer.intoRawFiles()[0]!)

        expect(content).toContain('// Manages users')
        expect(content).toContain('// Returns one user')
        expect(content).toContain(
            'option (google.api.http).get = "/services.user.v1.UserService/user";'
        )
        expect(content).toMatch(
            /post: "\/services\.user\.v1\.UserService\/WhoAmI",\s*body: "\*"/
        )
    })

    test('Testing that a handler gets the parsed input and the global and service context', async ({
        expect,
    }) => {
        const client = getClient('services.user.v1.UserService', 'alice')

        await expect(client.GetUser({ id: '42' })).resolves.toStrictEqual({
            id: 42,
            owner: 'alice',
            callUuid: 'call-uuid',
        })
        await expect(client.WhoAmI({})).resolves.toStrictEqual({ user: 'alice' })
    })

    test('Testing that a streamed response is served', async ({ expect }) => {
        const client = getClient('services.user.v1.UserService', 'alice')

        await expect(Array.fromAsync(client.CountUp({ to: 3 }))).resolves.toStrictEqual([
            { value: 1 },
            { value: 2 },
            { value: 3 },
        ])
    })

    test('Testing that the service middlewares run before validation', async ({
        expect,
    }) => {
        const client = getClient('services.user.v1.UserService')

        await expect(Array.fromAsync(client.CountUp({ to: 0 }))).rejects.toMatchObject({
            code: Status.UNAUTHENTICATED,
        })
    })

    test('Testing that an invalid request is rejected', async ({ expect }) => {
        const client = getClient('services.user.v1.UserService', 'alice')

        await expect(Array.fromAsync(client.CountUp({ to: 0 }))).rejects.toMatchObject({
            code: Status.INVALID_ARGUMENT,
        })
    })

    test('Testing that a service of another package is served', async ({ expect }) => {
        const client = getClient('services.health.v1.HealthService')

        await expect(client.Check({})).resolves.toEqual({})
    })

    test('Testing that reflection lists the services and resolves the symbols of every package', async ({
        expect,
    }) => {
        const client = createClient(ServerReflectionService, channel) as unknown as {
            serverReflectionInfo: (
                requests: AsyncIterable<ServerReflectionRequest>
            ) => AsyncIterable<ServerReflectionResponse>
        }

        const [listResponse, symbolResponse] = await Array.fromAsync(
            client.serverReflectionInfo(
                (async function* () {
                    yield new ServerReflectionRequest().setListServices('*')
                    yield new ServerReflectionRequest().setFileContainingSymbol(
                        'services.health.v1.HealthService'
                    )
                })()
            )
        )

        expect(
            listResponse!
                .getListServicesResponse()!
                .getServiceList()
                .map((service) => service.getName())
        ).toStrictEqual([
            'services.user.v1.UserService',
            'services.health.v1.HealthService',
        ])
        expect(symbolResponse!.getErrorResponse()).toBeUndefined()
        expect(
            symbolResponse!.getFileDescriptorResponse()!.getFileDescriptorProtoList()
        ).toHaveLength(1)
    })

    test('Testing that adding a service after loading is rejected', ({ expect }) => {
        expect(() => rpcServer.addService(new HealthService())).toThrow(
            'Cannot add "services.health.v1.HealthService" once the services are loaded'
        )
    })

    test('Testing that a protoset error is thrown when the services are loaded', ({
        expect,
    }) => {
        const failingServer = new RpcServer(createServer())
        const resolveType = vi
            .spyOn(Proto3ProtosetResolver.prototype, 'resolveType')
            .mockImplementation(() => {
                throw new Error('Unresolvable protoset')
            })

        failingServer.addService(new HealthService())

        try {
            expect(() => failingServer.loadServices()).toThrow('Unresolvable protoset')
        } finally {
            resolveType.mockRestore()
        }

        expect(() => failingServer.loadServices()).not.toThrow()
    })
})
