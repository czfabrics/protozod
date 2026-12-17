<!-- ⚠️ This README has been generated from the file(s) ".blueprint.md" ⚠️--><h1 align="center">@czfabrics/zod-grpc</h1>
<p align="center">
		<a href="https://npmcharts.com/compare/@czfabrics/zod-grpc?minimal=true"><img alt="Downloads per month" src="https://img.shields.io/npm/dm/@czfabrics/zod-grpc.svg" height="20"/></a>
<a href="https://www.npmjs.com/package/@czfabrics/zod-grpc"><img alt="NPM Version" src="https://img.shields.io/npm/v/@czfabrics/zod-grpc.svg" height="20"/></a>
<a href="https://github.com/czfabrics/protozod/graphs/commit-activity"><img alt="Maintained" src="https://img.shields.io/badge/Maintained%3F-yes-green.svg" height="20"/></a>
	</p>

<p align="center">
  <b>gRPC servers, clients and runtime codecs driven by the Zod schemas of @czfabrics/zod-to-proto, without a .proto file or generated code.</b></br>
  <sub><sub>
</p>

<br />


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#table-of-contents)

## Table of Contents

* [Overview](#overview)
	* [Key Features](#key-features)
* [Installation](#installation)
	* [Bun](#bun)
	* [Yarn](#yarn)
	* [NPM](#npm)
	* [Effect and NestJS](#effect-and-nestjs)
* [Usage](#usage)
	* [gRPC runtime](#grpc-runtime)
	* [gRPC server](#grpc-server)
	* [gRPC client](#grpc-client)
	* [Effect](#effect)
	* [NestJS](#nestjs)
* [Compatibility](#compatibility)
	* [Runtime](#runtime)
* [ts-proto runtime](#ts-proto-runtime)
	* [Options that shape the values](#options-that-shape-the-values)
	* [Where the runtime differs today](#where-the-runtime-differs-today)
	* [Options that only shape the generated code](#options-that-only-shape-the-generated-code)
* [Plugin](#plugin)
	* [Void type](#void-type)
	* [Absent value](#absent-value)
* [License](#license)

[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#overview)

## Overview

gRPC servers, clients and runtime codecs driven by the Zod schemas of @czfabrics/zod-to-proto, without a .proto file or generated code.

### Key Features

- **No codegen**: Serve and call gRPC services straight from the Zod schemas of
  a `@czfabrics/zod-to-proto` definition.
- **Runtime codecs**: Encode and decode with the JS shapes the schemas were
  written in, byte-identical on the wire to the generated `.proto`.
- **Zod validation**: Every request and response is parsed by its schema.
- **Typed services and clients**: `RpcService`, `RpcServer`, `RpcContract` and
  `RpcClient` infer handlers and calls from the schemas.


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#installation)

## Installation

### Bun

```sh
bun add @czfabrics/zod-grpc@0.3.0-beta.1 @czfabrics/zod-to-proto zod
```

### Yarn

```sh
yarn add @czfabrics/zod-grpc@0.3.0-beta.1 @czfabrics/zod-to-proto zod
```

### NPM

```sh
npm install @czfabrics/zod-grpc@0.3.0-beta.1 @czfabrics/zod-to-proto zod
```

### Effect and NestJS

`@czfabrics/zod-grpc/effect` needs `effect`:

```sh
bun add effect
```

`@czfabrics/zod-grpc/nestjs` needs NestJS and its peers:

```sh
bun add @nestjs/common @nestjs/core @nestjs/microservices reflect-metadata rxjs
```

`@czfabrics/zod-grpc/nestjs` loads NestJS 12, which is ESM-only: `require` needs
Node ≥ 20.19 or ≥ 22.12.


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#usage)

## Usage

### gRPC runtime

`zodToRuntime` returns a runnable counterpart of the same definition instead of
`.proto` text: a `protobufjs` root and one `@grpc/grpc-js` `ServiceDefinition` per
service, keyed by fully qualified service name.

```ts
import { MessageIn } from '@czfabrics/zod-to-proto'
import { zodToRuntime } from '@czfabrics/zod-grpc'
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
import { MessageIn } from '@czfabrics/zod-to-proto'
import { createRpcServer, zodToRuntime } from '@czfabrics/zod-grpc'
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
} from '@czfabrics/zod-grpc'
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
import { zodToProto } from '@czfabrics/zod-to-proto'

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
} from '@czfabrics/zod-grpc'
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

`@czfabrics/zod-grpc/effect` serves and calls the same `RpcContract` with Effect:
handlers return an `Effect` or a `Stream`, the server is a `Layer`, and client
methods return an `Effect` or a `Stream`.

A runnable todo list using it: [`examples/effect-todo`](https://github.com/czfabrics/protozod/tree/develop/examples/effect-todo).

```ts
import { createRpcServer, RpcServer } from '@czfabrics/zod-grpc'
import {
    EffectRpcClient,
    EffectRpcServer,
    EffectRpcService,
    EffectRpcStatusError,
} from '@czfabrics/zod-grpc/effect'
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

- Everything here is imported from `@czfabrics/zod-grpc/effect`.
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

`@czfabrics/zod-grpc/nestjs` serves an `RpcContract` from NestJS controllers, through
a custom transport, and injects `RpcClient`s.

A runnable todo list using it: [`examples/nestjs-todo`](https://github.com/czfabrics/protozod/tree/develop/examples/nestjs-todo).

```ts
import 'reflect-metadata'

import { RpcClient } from '@czfabrics/zod-grpc'
import {
    InjectNestRpcClient,
    NestRpcClientModule,
    NestRpcContext,
    NestRpcMethod,
    NestRpcTransport,
    type NestRpcInput,
} from '@czfabrics/zod-grpc/nestjs'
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

- Everything here is imported from `@czfabrics/zod-grpc/nestjs`.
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


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#compatibility)

## Compatibility

### Runtime

`zodToRuntime` converts values at the codec boundary so they match the Zod schemas they
came from rather than the protobuf wire representation. The wire format itself is
unaffected — a message encoded here is byte-identical to one produced from the generated
`.proto`.
Decoded values aim to match the code ts-proto generates with the options listed in
[ts-proto runtime](#ts-proto-runtime).

| Proto3                                              | JS at runtime                | Notice                                                              |
| --------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------- |
| `string`                                            | `string`                     |                                                                       |
| `bool`                                              | `boolean`                    |                                                                       |
| `bytes`                                             | `Uint8Array`                 |                                                                       |
| `int32`<br>`uint32`<br>`sint32`<br>`fixed32`<br>`sfixed32`<br>`float`<br>`double` | `number` |                                                            |
| `int64`<br>`uint64`<br>`sint64`<br>`fixed64`<br>`sfixed64` | `number` or `bigint`  | `number` for `z.int()`, `bigint` for `z.int64()`/`z.uint64()`.        |
| `enum`                                              | `string`                     | The value name (`'VIEWER'`), not its id. An id the schema does not declare throws on decode. |
| `repeated`                                          | `Array`                      | Absent means `[]`. `null` encodes as absent.                          |
| `repeated` from a `z.set`                           | `Set`                        | Absent means an empty `Set`. ts-proto uses an `Array` instead.        |
| `map`                                               | `Record`                     | Keys are passed through verbatim, never camel cased. A 64-bit key decodes to its decimal string. `null` encodes as absent. |
| `oneof`                                             | `{ $case, value }`           | The shape `pz.oneOfUnion` produces. The last member on the wire wins. |
| `optional`                                          | absent key                   | A non-optional absent field decodes to its proto3 default instead.    |

Field keys are camelCase at runtime and snake_case in the `.proto`: a Zod `fullName`
is declared `full_name` and decodes back to `fullName`. A key whose casing does not round
trip through `snakeCase`/`camelCase` — an acronym such as `userID`, or a snake_case key —
makes the conversion throw: write it `userId`. So does a key whose JSON name differs,
such as `field_1`, whose `json_name` is `field1`: write it `field1`.

The value an absent field decodes to can be changed: see
[Absent value](#absent-value).

**Note on 64-bit integers.** A value outside the safe integer range decoded for a
`z.int()` field throws, validation or not.

Only the `protobufjs` well-known google types (`any`, `duration`, `empty`, `field_mask`,
`struct`, `timestamp`, `wrappers`) resolve at runtime. The conversions above do **not**
apply to them: they keep their `protobufjs` representation, so a `google.protobuf.Empty`
response — the default for a function without an `out` — decodes to an `Empty` message
instance rather than a plain `{}`, and a `google.protobuf.Timestamp` decodes to
`{ seconds, nanos }` with `seconds` as a `Long`. Any other imported type used as a field
or an rpc input/output throws, naming its import path. Extension imports (protovalidate,
gateway annotations) are ignored by the codecs but kept in `protoset`.

Values are validated by the Zod schemas instead of protovalidate. `validation`, returned
by `zodToRuntime`, is a `nice-grpc` server middleware: a request failing its schema
answers `INVALID_ARGUMENT`, a response failing its schema answers `INTERNAL`. Handlers
receive the schema's parsed output, so transforms and defaults apply.


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#ts-proto-runtime)

## ts-proto runtime

`zodToRuntime` aims to encode and decode the same values as the code
[ts-proto](https://github.com/stephenh/ts-proto) generates from the `.proto`
written by `zodToProto`, when ts-proto runs with these options:

```
outputServices=generic-definitions
env=node
useExactTypes=false
useOptionals=messages
enumsAsLiterals=true
annotateFilesWithVersion=true
initializeFieldsAsUndefined=false
outputIndex=true
comments=false
typePrefix=_
exportCommonSymbols=false
oneof=unions-value
unrecognizedEnum=false
stringEnums=true
esModuleInterop=true
```

A service built on either side can then talk to the other, and a value read
through `zodToRuntime` has the shape a ts-proto client expects, except a field
from a `z.set`: a `Set` here, an `Array` in ts-proto, the same bytes on the wire.

### Options that shape the values

These decide what a decoded value looks like, so the runtime has to match them.

| Option                              | Value shape                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `oneof=unions-value`                | A oneof is `{ $case, value }`, the shape `pz.oneOfUnion` builds.                                              |
| `stringEnums=true`                  | An enum value is its name as a string, not its number.                                                        |
| `enumsAsLiterals=true`              | Enums are `as const` objects with a literal union type, no TS `enum`.                                         |
| `unrecognizedEnum=false`            | No `UNRECOGNIZED` member: an undeclared enum value is not a value.                                            |
| `useOptionals=messages`             | A message or a proto3 `optional` field may be absent; any other field is always present, at its default.      |
| `initializeFieldsAsUndefined=false` | An absent optional field is a missing key, not a key set to `undefined`; a oneof still starts as `undefined`. |
| `env=node`                          | `bytes` is a `Buffer`.                                                                                        |

### Where the runtime differs today

- `bytes` decodes to a `Uint8Array`, where ts-proto gives a `Buffer`.
- A 64-bit integer from `z.int64()` or `z.uint64()` decodes to a `bigint`, where
  ts-proto, without `forceLong`, gives a `number`.

### Options that only shape the generated code

These change the TypeScript ts-proto writes, not the values it exchanges:
`outputServices=generic-definitions`, `useExactTypes=false`,
`annotateFilesWithVersion=true`, `outputIndex=true`, `comments=false`,
`typePrefix=_`, `exportCommonSymbols=false` and `esModuleInterop=true`.


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#plugin)

## Plugin

### Void type

`zodToRuntime` takes the `protoVoidType` setting of `zodToProto`, but only
resolves the `protobufjs` well-known google types: any other imported type
throws there, naming its import path.

### Absent value

The value an absent field decodes to at runtime comes from the
`absentValueStrategy` setting of `zodToRuntime`. The default strategy returns a
copy of the matching entry of `PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES`, and
`undefined` leaves the key out. Pass your own values to change them:

```ts
zodToRuntime(<...>, {
    absentValueStrategy: new Proto3RuntimeDefaultAbsentValueStrategy({
        ...PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES,
        bytes: Buffer.alloc(0),
    }),
})
```

An enum always falls back to its value numbered 0. To change that too, implement
`Proto3RuntimeAbsentValueStrategy`, whose `getAbsentValue(field)` receives the
`protobufjs` field.


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#license)

## License
	
Licensed under [MIT](https://opensource.org/licenses/MIT).
