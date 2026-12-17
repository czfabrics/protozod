## Usage

### gRPC runtime

`zodToRuntime` returns a runnable counterpart of the same definition instead of
`.proto` text: a `protobufjs` root and one `@grpc/grpc-js` `ServiceDefinition` per
service, keyed by fully qualified service name.

```ts
import { MessageIn } from '{{ siblings.zodToProto.name }}'
import { zodToRuntime } from '{{ pkg.name }}'
import { Server, ServerCredentials, makeClientConstructor } from '@grpc/grpc-js'
import z from 'zod'

const PostUsersInput = z.object({
    fullName: z.string(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const { root, services } = zodToRuntime({
    syntax: 'proto3',
    packageName: 'services.user.v1',
    services: [
        {
            name: 'UserService',
            functions: [
                {
                    name: 'PostUsers',
                    in: MessageIn.new(PostUsersInput),
                },
            ],
        },
    ],
})

const definition = services['services.user.v1.UserService']!

const server = new Server()

server.addService(definition, {
    PostUsers: (call, callback) => {
        //// `call.request` is `{ fullName: string, role: 'ADMIN' | 'VIEWER' }`
        callback(null, {})
    },
})

server.bindAsync('0.0.0.0:50051', ServerCredentials.createInsecure(), () => {})

const UserClient = makeClientConstructor(definition, 'UserService')
```

**Result:**

```ts
{
    root: Root,                                   //// protobufjs, for lookups
    services: {
        'services.user.v1.UserService': {
            PostUsers: {
                path: '/services.user.v1.UserService/PostUsers',
                originalName: 'postUsers',        //// camelCase, as `@grpc/proto-loader` emits
                requestStream: false,
                responseStream: false,
                requestSerialize: (value) => Buffer,
                requestDeserialize: (bytes) => object,
                responseSerialize: (value) => Buffer,
                responseDeserialize: (bytes) => object,
            },
        },
    },
}
```

Methods are keyed by their Proto3 name (`PostUsers`) with `originalName` holding the
camelCase form, matching what `@grpc/proto-loader` produces.

The same definition is accepted as-is by `nice-grpc`, which also takes what
`zodToRuntime` returns beside it:

- `validation`, a middleware checking every request and response against the Zod
  schemas
- `reflection`, the server reflection service of the given services, so tools like
  `grpcurl` work without the `.proto` files
- `protoset`, the encoded `FileDescriptorSet` that `reflection` serves, external
  imports included

`zodToRuntime` also takes a list of `zodToProto` inputs, one per package, as in
`zodToRuntime([usersRaw, billingRaw])`, and returns one runtime for all of them: every
service, one `validation`, one `protoset` holding each imported file once and one
`reflection` listing every service. A package may appear only once in the list.

```ts
import { MessageIn } from '{{ siblings.zodToProto.name }}'
import { createRpcServer, zodToRuntime } from '{{ pkg.name }}'
import z from 'zod'

const PostUsersInput = z.object({
    fullName: z.string(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const { services, validation, reflection } = zodToRuntime({
    syntax: 'proto3',
    packageName: 'services.user.v1',
    services: [
        {
            name: 'UserService',
            functions: [
                {
                    name: 'PostUsers',
                    in: MessageIn.new(PostUsersInput),
                },
            ],
        },
    ],
})

const server = createRpcServer().use(validation)

server.add(services['services.user.v1.UserService']!, {
    PostUsers: async (request: z.output<typeof PostUsersInput>) => {
        //// `validation` already parsed `request` with `PostUsersInput`
        return {}
    },
})

server.add(reflection.definition, reflection.implementation)

await server.listen('0.0.0.0:50051')
```

A plain `@grpc/grpc-js` server gets no validation: the middleware needs `nice-grpc`.

Values crossing the codecs use the JS shapes the Zod schemas were written in, not the
protobuf ones — see [Compatibility](#runtime) for the full table:

- keys are camelCase (`fullName`), while the `.proto` declares them snake_case
  (`full_name`)
- enums are their string names (`'VIEWER'`), not their numeric ids
- `oneof` values are `{ $case, value }`, as produced by `pz.oneOfUnion`
- 64-bit integers are `number` for `z.int()` and `bigint` for `z.int64()`
- an absent `optional` field is an absent key

Only the `protobufjs` well-known google types resolve at runtime. Any other imported
type used as a field or an rpc input/output throws, naming the import path. Extension
imports (protovalidate, gateway annotations) are ignored by the codecs but kept in
`protoset`.

### gRPC server

`RpcService` declares a service and its handlers together; `RpcServer` serves
them on a `nice-grpc` server, with validation and reflection, without any
`.proto` file or generated code.

```ts
import {
    createRpcServer,
    RpcServer,
    RpcService,
    type RpcMiddleware,
} from '{{ pkg.name }}'
import { ServerError, Status } from 'nice-grpc'
import z from 'zod'

type CallUuidExt = { callUuid: string }

const setCallUuid: RpcMiddleware<{}, CallUuidExt> = async function* (
    call,
    context
) {
    const callUuid = crypto.randomUUID()

    return yield* call.next(call.request, { ...context, callUuid })
}

const auth: RpcMiddleware<CallUuidExt, { user: string }> = async function* (
    call,
    context
) {
    const user = context.metadata.get('user')

    if (user === undefined) {
        throw new ServerError(Status.UNAUTHENTICATED, 'Missing user')
    }

    return yield* call.next(call.request, { ...context, user })
}

//// Services reached through `setCallUuid` declare its context extension once
const AppRpcService = RpcService.withContext<CallUuidExt>()

const UserService = AppRpcService.new(
    {
        name: 'UserService',
        packageName: 'services.user.v1',
        description: 'Manages users',
        with: [auth],
    },
    function () {
        this.newFunction(
            {
                name: 'GetUser',
                input: z.object({ id: z.string() }),
                output: z.object({ id: z.string(), owner: z.string() }),
                http: { method: 'get' },
            },
            async function (input, context) {
                return { id: input.id, owner: context.user }
            }
        )
    }
)

const rpcServer = new RpcServer(createRpcServer().use(setCallUuid))

rpcServer.addService(new UserService())
rpcServer.loadServices()

await rpcServer.server.listen('0.0.0.0:50051')
```

- `RpcService.new` is `RpcService.withContext<{}>().new`, for a server with no
  context extension.
- `with` is checked at compile time: a middleware needing a context key no
  earlier middleware sets is a type error.
- A handler receives its input as parsed by `input` (`z.output`) and returns
  what `output` parses (`z.input`). Without `input` it only receives the
  context.
- `inStream` and `outStream` turn the input or the output into an
  `AsyncIterable`.
- A call runs the server's `use` middlewares, then the service's `with`
  middlewares, then validation, then the handler.
- `http` adds a `google.api.http` annotation to
  `/<http.pathPrefix>/<suffixPath>`, defaulting to
  `/services.user.v1.UserService/GetUser`, with `body: "*"` unless the method is
  `get` or `delete`.
- `loadServices()` mounts every service and the reflection service. No service
  can be added after it.
- `createRpcServer(options)` is `nice-grpc`'s `createServer` with grpc-js
  channelz off, which saves its per-call bookkeeping; pass
  `{ 'grpc.enable_channelz': 1 }` to keep it.

`rpcServer.intoRawFiles()` returns one `zodToProto` input per package, to write
the `.proto` files a gateway or another client is generated from:

```ts
import { zodToProto } from '{{ siblings.zodToProto.name }}'

for (const raw of rpcServer.intoRawFiles()) {
    const content = zodToProto(raw)
    //// write `content` to `${raw.packageName.replaceAll('.', '/')}.proto`
}
```

Settings given to `zodToProto` or `zodToRuntime` must also be given to
`new RpcServer(server, settings)`, so both produce the same messages.

### gRPC client

A service called from another package declares its functions in an
`RpcContract`, kept in a package both sides import. The server implements it
and `RpcClient` calls it, with no `.proto` file or generated code on either
side.

```ts
import {
    createRpcServer,
    RpcClient,
    RpcContract,
    RpcServer,
    RpcService,
} from '{{ pkg.name }}'
import { createChannel, Metadata } from 'nice-grpc'
import z from 'zod'

//// shared package
export const UserContract = RpcContract.new({
    name: 'UserService',
    packageName: 'services.user.v1',
    functions: {
        GetUser: {
            input: z.object({ id: z.string() }),
            output: z.object({
                id: z.string(),
                role: z.string().default('VIEWER'),
            }),
            http: { method: 'get' },
        },
    },
})

//// server
const UserService = RpcService.implement(
    UserContract,
    { with: [] },
    {
        async GetUser(input) {
            return { id: input.id }
        },
    }
)

const rpcServer = new RpcServer(createRpcServer())

rpcServer.addService(new UserService())
rpcServer.loadServices()

await rpcServer.server.listen('0.0.0.0:50051')

//// client
const client = RpcClient.new(UserContract, createChannel('localhost:50051'), {
    callOptions: { metadata: Metadata({ Authorization: 'Bearer <jwt>' }) },
})

const user = await client.GetUser({ id: '42' })
//// `user` is `{ id: string, role: string }`
```

- A contract takes the function options of `newFunction`, keyed by function
  name, and the service options of `RpcService.new` except `with`.
- `implement` takes one handler per function: a missing one is a type error.
  `RpcService.withContext<...>().implement` binds a server context extension,
  as `new` does.
- A client method takes what `input` parses (`z.input`) and returns what the
  server's validation produced (`z.output` of `output`). A function without
  `input` needs no request.
- `callOptions` apply to every call; the second argument of a method overrides
  them for that call.
- A server error is thrown as a `ClientError` holding its gRPC status.
- `RpcClient.new` builds the codecs of the whole contract: create the client
  once and reuse it, passing per call what changes, like a token.
- Settings given to the server must also be given to the client, through
  `RpcClient.new(contract, channel, { settings })`.

### Effect

`{{ pkg.name }}/effect` serves and calls the same `RpcContract` with Effect:
handlers return an `Effect` or a `Stream`, the server is a `Layer`, and client
methods return an `Effect` or a `Stream`.

A runnable todo list using it: [`examples/effect-todo`]({{ examples.effect }}).

```ts
import { createRpcServer, RpcServer } from '{{ pkg.name }}'
import {
    EffectRpcClient,
    EffectRpcServer,
    EffectRpcService,
    EffectRpcStatusError,
} from '{{ pkg.name }}/effect'
import { Context, Effect, Layer } from 'effect'
import { createChannel, Status } from 'nice-grpc'

class UserRepository extends Context.Service<
    UserRepository,
    { find: (id: string) => Effect.Effect<{ id: string } | undefined> }
>()('UserRepository') {}

const UserRepositoryLive = Layer.succeed(UserRepository, {
    find: (id) => Effect.succeed(id === '42' ? { id } : undefined),
})

//// server, with `UserContract` from the gRPC client example
const UserService = EffectRpcService.withContext<{}, UserRepository>().implement(
    UserContract,
    { with: [] },
    {
        GetUser: (input) =>
            Effect.gen(function* () {
                const user = yield* (yield* UserRepository).find(input.id)

                if (user === undefined) {
                    return yield* Effect.fail(
                        new EffectRpcStatusError({
                            status: Status.NOT_FOUND,
                            details: 'No user',
                        })
                    )
                }

                return user
            }),
    }
)

Layer.launch(
    EffectRpcServer.layer({
        rpcServer: new RpcServer(createRpcServer()),
        services: [UserService],
        address: '0.0.0.0:50051',
    }).pipe(Layer.provide(UserRepositoryLive))
).pipe(Effect.runFork)

//// client
const client = EffectRpcClient.new(UserContract, createChannel('localhost:50051'))

const program = Effect.gen(function* () {
    const user = yield* client.GetUser({ id: '42' })
    //// `user` is `{ id: string, role: string }`
})
```

- Everything here is imported from `{{ pkg.name }}/effect`.
- A handler returns an `Effect`, or a `Stream` when `outStream` is set, and
  fails only with `EffectRpcStatusError`. A defect answers `UNKNOWN`, an
  interruption `CANCELLED`.
- The services handlers need are declared as `R` in
  `EffectRpcService.withContext<Ext, R>()`; `EffectRpcService.implement` and
  `new` require none.
- A service built by hand takes a `Context.Context<R>`:
  `new UserService(await runtime.context())` with a `ManagedRuntime`.
- `with` middlewares are the `nice-grpc` ones of `RpcService`.
- Client methods fail with `EffectRpcStatusError`; streams in and out are
  `Stream`s; interrupting a call cancels it.

### NestJS

`{{ pkg.name }}/nestjs` serves an `RpcContract` from NestJS controllers, through
a custom transport, and injects `RpcClient`s.

A runnable todo list using it: [`examples/nestjs-todo`]({{ examples.nestjs }}).

```ts
import 'reflect-metadata'

import { RpcClient } from '{{ pkg.name }}'
import {
    InjectNestRpcClient,
    NestRpcClientModule,
    NestRpcContext,
    NestRpcMethod,
    NestRpcTransport,
    type NestRpcInput,
} from '{{ pkg.name }}/nestjs'
import { Controller, Injectable, Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { Ctx, Payload, RpcException } from '@nestjs/microservices'
import { Status } from 'nice-grpc'

//// server, with `UserContract` from the gRPC client example
@Controller()
class UserController {
    @NestRpcMethod(UserContract, 'GetUser')
    getUser(
        @Payload() input: NestRpcInput<typeof UserContract, 'GetUser'>,
        @Ctx() context: NestRpcContext
    ) {
        if (input.id !== '42') {
            throw new RpcException({ code: Status.NOT_FOUND, message: 'No user' })
        }

        return { id: input.id }
    }
}

@Module({ controllers: [UserController] })
class AppModule {}

const app = await NestFactory.createMicroservice(AppModule, {
    strategy: new NestRpcTransport({ address: '0.0.0.0:50051' }),
})

await app.listen()

//// client
@Injectable()
class UserGateway {
    constructor(
        @InjectNestRpcClient(UserContract)
        private readonly users: RpcClient<typeof UserContract>
    ) {}
}

@Module({
    imports: [
        NestRpcClientModule.register({
            contract: UserContract,
            address: 'localhost:50051',
        }),
    ],
    providers: [UserGateway],
})
class ClientModule {}
```

- Everything here is imported from `{{ pkg.name }}/nestjs`.
- Every function of a contract needs a `@NestRpcMethod`, or `listen` fails
  naming the missing ones.
- Guards, interceptors, pipes and exception filters apply as for any Nest
  microservice.
- Throw `RpcException({ code: Status.X, message })` to answer a status: any
  other error answers `INTERNAL`.
- Streams are `Observable`s, in and out.
- `NestRpcContext#getMetadata()` gives the call metadata.
- `new NestRpcTransport({ address, server, settings })` takes a `nice-grpc`
  server for its `use` middlewares, `createRpcServer()` by default, and the
  settings given to `zodToProto`.
