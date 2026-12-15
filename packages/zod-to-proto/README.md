<!-- ⚠️ This README has been generated from the file(s) ".blueprint.md" ⚠️--><h1 align="center">@czfabrics/zod-to-proto</h1>
<p align="center">
		<a href="https://npmcharts.com/compare/@czfabrics/zod-to-proto?minimal=true"><img alt="Downloads per month" src="https://img.shields.io/npm/dm/@czfabrics/zod-to-proto.svg" height="20"/></a>
<a href="https://www.npmjs.com/package/@czfabrics/zod-to-proto"><img alt="NPM Version" src="https://img.shields.io/npm/v/@czfabrics/zod-to-proto.svg" height="20"/></a>
<a href="https://github.com/czfabrics/zod-to-proto/graphs/commit-activity"><img alt="Maintained" src="https://img.shields.io/badge/Maintained%3F-yes-green.svg" height="20"/></a>
	</p>

<p align="center">
  <b>A TypeScript library for seamlessly converting Zod schemas into Protocol Buffers v3 definitions, with built-in support for generating RPC services and functions from structured object definitions.</b></br>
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
* [Quick Start](#quick-start)
* [Usage](#usage)
	* [Basic](#basic)
	* [gRPC Service](#grpc-service)
	* [gRPC runtime](#grpc-runtime)
	* [gRPC server](#grpc-server)
	* [gRPC client](#grpc-client)
	* [gRPC Service with gRPC gateway annotations](#grpc-service-with-grpc-gateway-annotations)
	* [Type prefix](#type-prefix)
	* [Enforced typecheck](#enforced-typecheck)
	* [Extension](#extension)
	* [Protovalidate rules](#protovalidate-rules)
* [Compatibility](#compatibility)
	* [Zod](#zod)
	* [Proto3](#proto3)
	* [Protovalidate](#protovalidate)
	* [Google](#google)
	* [Runtime](#runtime)
* [ts-proto runtime](#ts-proto-runtime)
	* [Options that shape the values](#options-that-shape-the-values)
	* [Where the runtime differs today](#where-the-runtime-differs-today)
	* [Options that only shape the generated code](#options-that-only-shape-the-generated-code)
* [Plugin](#plugin)
	* [Custom Type](#custom-type)
	* [Void type](#void-type)
	* [Absent value](#absent-value)
	* [Custom Extension](#custom-extension)
	* [Zod Conversion Transformer](#zod-conversion-transformer)
		* [Writing a transformer](#writing-a-transformer)
		* [Using a Transformer](#using-a-transformer)
* [License](#license)

[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#overview)

## Overview

A TypeScript library for seamlessly converting Zod schemas into Protocol Buffers v3 definitions, with built-in support for generating RPC services and functions from structured object definitions.

### Key Features

- **Zod support**: Write your Zod schemas and convert them to Protobuf definitions.
- **Typesafe Zod conversion**: If it throws a TypeScript error, it’s not supported. Simple as that.
- **gRPC support**: Define your gRPC services in a TypeScript-first way.
- **Type-safe structured objects**: Write your Protobuf definitions in a TypeScript-first way and convert them into proto3 files.
- **Flexible Zod conversion**: Write custom transformers to modify Protobuf definitions after conversion.


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#installation)

## Installation

### Bun

```sh
bun add @czfabrics/zod-to-proto@0.2.0
```

### Yarn

```sh
yarn add @czfabrics/zod-to-proto@0.2.0
```

### NPM

```sh
npm install @czfabrics/zod-to-proto@0.2.0
```


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#quick-start)

## Quick Start

```ts
import { UnscopedMessage, zodToProto } from '@czfabrics/zod-to-proto'
import z from 'zod'

const User = z.object({
    id: z.int64(),
    fullName: z.string().optional(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.authentication.v1',
    services: [],
    unscopedMessages: {
        user: UnscopedMessage.new('OUT', User),
    },
})
```

**Result:**

```proto
syntax = "proto3";

import "buf/validate/validate.proto";

package services.authentication.v1;

message UserRole {
  enum Value {
    ADMIN = 0;
    VIEWER = 1;
  }
}

message User {
  int64 id = 1;
  optional string full_name = 2;
  UserRole.Value role = 3 [
    (buf.validate.field).enum = {
      defined_only: true
    }
  ];
}
```


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#usage)

## Usage

### Basic

```ts
import { UnscopedMessage, zodToProto } from '@czfabrics/zod-to-proto'
import z from 'zod'

const User = z.object({
    id: z.int64(),
    fullName: z.string().optional(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.authentication.v1',
    services: [],
    unscopedMessages: {
        user: UnscopedMessage.new('OUT', User),
    },
})
```

**Result:**

```proto
syntax = "proto3";

import "buf/validate/validate.proto";

package services.authentication.v1;

message UserRole {
  enum Value {
    ADMIN = 0;
    VIEWER = 1;
  }
}

message User {
  int64 id = 1;
  optional string full_name = 2;
  UserRole.Value role = 3 [
    (buf.validate.field).enum = {
      defined_only: true
    }
  ];
}
```

### gRPC Service

```ts
import { MessageOut, zodToProto } from '@czfabrics/zod-to-proto'
import z from 'zod'

const User = z.object({
    id: z.int64(),
    fullName: z.string().optional(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.user.v1',
    services: [
        {
            name: 'UserService',
            functions: [
                {
                    name: 'GetUsers',
                    in: undefined,
                    inStream: false,
                    out: MessageOut.new(
                        z.object({
                            users: z.array(User),
                        })
                    ),
                    outStream: true,
                },
            ],
        },
    ],
})
```

**Result:**

```proto
syntax = "proto3";

import "google/protobuf/empty.proto";
import "buf/validate/validate.proto";

package services.user.v1;

service UserService {
  rpc GetUsers(google.protobuf.Empty) returns (stream GetUsersOutput) {}
}

message UserRole {
  enum Value {
    ADMIN = 0;
    VIEWER = 1;
  }
}

message GetUsersOutputUser {
  int64 id = 1;
  optional string full_name = 2;
  UserRole.Value role = 3 [
    (buf.validate.field).enum = {
      defined_only: true
    }
  ];
}

message GetUsersOutput {
  repeated GetUsersOutputUser users = 1;
}
```

### gRPC runtime

`zodToRuntime` returns a runnable counterpart of the same definition instead of
`.proto` text: a `protobufjs` root and one `@grpc/grpc-js` `ServiceDefinition` per
service, keyed by fully qualified service name.

```ts
import { MessageIn, zodToRuntime } from '@czfabrics/zod-to-proto'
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
- `reflection`, the server reflection service of the file's services, so tools like
  `grpcurl` work without the `.proto` files
- `protoset`, the encoded `FileDescriptorSet` that `reflection` serves, external
  imports included

```ts
import { MessageIn, zodToRuntime } from '@czfabrics/zod-to-proto'
import { createServer } from 'nice-grpc'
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

const server = createServer().use(validation)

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
import { RpcServer, RpcService, type RpcMiddleware } from '@czfabrics/zod-to-proto'
import { createServer, ServerError, Status } from 'nice-grpc'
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

const rpcServer = new RpcServer(createServer().use(setCallUuid))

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
import { RpcClient, RpcContract, RpcServer, RpcService } from '@czfabrics/zod-to-proto'
import { createChannel, createServer, Metadata } from 'nice-grpc'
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

const rpcServer = new RpcServer(createServer())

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

### gRPC Service with gRPC gateway annotations

```ts
import { MessageIn, Proto3HttpAnnotation, zodToProto } from '@czfabrics/zod-to-proto'
import z from 'zod'

const User = z.object({
    id: z.int64(),
    fullName: z.string().optional(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.user.v1',
    services: [
        {
            name: 'UserService',
            functions: [
                {
                    name: 'AddUser',
                    in: MessageIn.new(
                        z.object({
                            user: User.omit({ id: true }),
                        })
                    ),
                    extensions: [
                        Proto3HttpAnnotation.useExtension({
                            post: '/users',
                            body: '*',
                        }),
                    ],
                },
            ],
        },
    ],
})
```

**Result:**

```proto
syntax = "proto3";

import "buf/validate/validate.proto";
import "google/protobuf/empty.proto";
import "google/api/annotations.proto";

package services.user.v1;

service UserService {
  rpc AddUser(AddUserInput) returns (google.protobuf.Empty) {
    option (google.api.http) = {
      post: "/users",
      body: "*"
    };
  }
}

message UserRole {
  enum Value {
    ADMIN = 0;
    VIEWER = 1;
  }
}

message AddUserInputUser {
  optional string full_name = 1;
  UserRole.Value role = 2 [
    (buf.validate.field).enum = {
      defined_only: true
    }
  ];
}

message AddUserInput {
  AddUserInputUser user = 1 [
    (buf.validate.field).required = true
  ];
}
```

### Type prefix

Three levels of type prefix: file, service, function.

```ts
import { MessageOut, zodToProto } from '@czfabrics/zod-to-proto'
import z from 'zod'

const User = z.object({
    id: z.int64(),
    fullName: z.string().optional(),
    role: z.enum(['ADMIN', 'VIEWER']),
})
const User2 = z.object({
    id: z.int64(),
    fullName: z.string().optional(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.user.v1',
    typePrefix: 'UserPackage', // First level prefix
    services: [
        {
            name: 'UserService',
            typePrefix: 'UserService', // Second level prefix
            functions: [
                {
                    name: 'GetUsers',
                    typePrefix: 'GetUsers', // Third level prefix
                    out: MessageOut.new(
                        z.object({
                            users: z.array(User),
                        })
                    ),
                },
            ],
        },
        {
            name: 'UserService2',
            typePrefix: 'UserService2',
            functions: [
                {
                    name: 'GetUsers',
                    typePrefix: 'GetUsers',
                    out: MessageOut.new(
                        z.object({
                            users: z.array(User2),
                        })
                    ),
                },
            ],
        },
    ],
})
```

**Result:**

```proto
syntax = "proto3";

import "google/protobuf/empty.proto";
import "buf/validate/validate.proto";

package services.user.v1;

service UserService {
  rpc GetUsers(google.protobuf.Empty) returns (UserPackageUserServiceGetUsersOutput) {}
}

service UserService2 {
  rpc GetUsers(google.protobuf.Empty) returns (UserPackageUserService2GetUsersOutput) {}
}

message UserPackageUserService2GetUsersUserRole {
  enum Value {
    ADMIN = 0;
    VIEWER = 1;
  }
}

message UserPackageUserService2GetUsersOutputUser {
  int64 id = 1;
  optional string full_name = 2;
  UserPackageUserService2GetUsersUserRole.Value role = 3 [
    (buf.validate.field).enum = {
      defined_only: true
    }
  ];
}

message UserPackageUserService2GetUsersOutput {
  repeated UserPackageUserService2GetUsersOutputUser users = 1;
}

message UserPackageUserServiceGetUsersUserRole {
  enum Value {
    ADMIN = 0;
    VIEWER = 1;
  }
}

message UserPackageUserServiceGetUsersOutputUser {
  int64 id = 1;
  optional string full_name = 2;
  UserPackageUserServiceGetUsersUserRole.Value role = 3 [
    (buf.validate.field).enum = {
      defined_only: true
    }
  ];
}

// UserPackage -> UserService -> GetUsers
message UserPackageUserServiceGetUsersOutput {
  repeated UserPackageUserServiceGetUsersOutputUser users = 1;
}
```

### Enforced typecheck

You can safely check if your schema is compatible. It will trigger a TypeScript error. Note that deeper schemas may slow down the TSC compiler.

```ts
import { UnscopedMessage, zodToProto } from '@czfabrics/zod-to-proto'
import z from 'zod'

const User = z.object({
    id: z.int64(),
    fullName: z.string().optional(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.authentification.v1',
    services: [],
    unscopedMessages: {
        user: UnscopedMessage.safeNew('OUT', User), // => No TS error because it's compatible
        user2: UnscopedMessage.safeNew(
            'OUT',
            z.object({
                createdAt: z.date(),
                // => TypeDebuggingError<"This Zod type 'date' is not supported">
                //
                // **Note:** You can make the schema compatible by using z.string().pipe(z.coerce.date()) or a ZodCodec.
                // This will result in the following proto field: `string created_at = 1;`
            })
        ),
        user3: UnscopedMessage.safeNew(
            'OUT',
            z.object({
                createdAt: z.codec(z.date(), z.iso.datetime(), {
                    decode: (date) => date.toISOString(),
                    encode: (isoString) => new Date(isoString),
                }),
                // => No TS error because it will take the 'out' schema of the Codec: `z.iso.datetime`
            })
        ),
        user4: UnscopedMessage.safeNew(
            'IN',
            z.object({
                createdAt: z.codec(z.iso.datetime(), z.date(), {
                    decode: (isoString) => new Date(isoString),
                    encode: (date) => date.toISOString(),
                }),
                // => No TS error because it will take the 'in' schema of the Codec: `z.iso.datetime`
            })
        ),
    },
})
```

_Note that you can utilize the type behind the `UnscopedMessage.safeNew` method in your own functions._

**Example of usage:**

```ts
import { CheckZodSchemaCompatibility, ZodPassthroughDirection } from '@czfabrics/zod-to-proto'
import { SomeType } from 'zod/v4/core'

export const safeNew = function <
    const TDirection extends ZodPassthroughDirection,
    const TSchema extends SomeType,
>(direction: TDirection, schema: CheckZodSchemaCompatibility<TDirection, TSchema>) {
    return schema
}
```

### Extension

```ts
import {
    MessageOut,
    Proto3Deprecated,
    Proto3HttpAnnotation,
    zodToProto,
} from '@czfabrics/zod-to-proto'
import z from 'zod'

const User = z.object({
    id: z.int64(),
    fullName: z.string().optional(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.authentification.v1',
    services: [
        {
            name: 'UserService',
            functions: [
                {
                    name: 'GetUsers',
                    out: MessageOut.new(
                        z.object({
                            users: z.array(User),
                        })
                    ),
                    outStream: true,
                    extensions: [
                        //// google.api.http option for gRPC restful gateway
                        Proto3HttpAnnotation.useExtension({
                            get: '/users',
                        }),
                    ],
                },
            ],
            extensions: [
                //// Global option
                Proto3Deprecated.useExtension(true),
            ],
        },
    ],
})
```

**Result:**

```proto
syntax = "proto3";

import "google/protobuf/empty.proto";
import "buf/validate/validate.proto";
import "google/api/annotations.proto";

package services.authentification.v1;

service UserService {
  option deprecated = true;
  rpc GetUsers(google.protobuf.Empty) returns (stream GetUsersOutput) {
    option (google.api.http).get = "/users";
  }
}

message UserRole {
  enum Value {
    ADMIN = 0;
    VIEWER = 1;
  }
}

message GetUsersOutputUser {
  int64 id = 1;
  optional string full_name = 2;
  UserRole.Value role = 3 [
    (buf.validate.field).enum = {
      defined_only: true
    }
  ];
}

message GetUsersOutput {
  repeated GetUsersOutputUser users = 1;
}
```

### Protovalidate rules

Zod checks with an exact protovalidate counterpart become `buf.validate.field`
rules. The full list is under [Protovalidate](#protovalidate).

```ts
import { MessageIn, zodToProto } from '@czfabrics/zod-to-proto'
import z from 'zod'

const AddAccountInput = z.object({
    age: z.int32().gte(18).lt(150),
    balance: z.int64().nonnegative(),
    handle: z.string().startsWith('@'),
    id: z.uuid(),
    lastIp: z.ipv4().optional(),
    plan: z.literal(['free', 'pro']),
    role: z.enum(['ADMIN', 'VIEWER']),
    tags: z.array(z.string().endsWith('!')).min(1).max(5),
    luckyNumbers: z.array(z.int32().positive()).max(3),
    labels: z.set(z.string()).max(4),
    quotas: z.record(z.string().startsWith('q_'), z.uint32().lte(1000)),
})

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.account.v1',
    services: [
        {
            name: 'AccountService',
            functions: [
                {
                    name: 'AddAccount',
                    in: MessageIn.new(AddAccountInput),
                },
            ],
        },
    ],
})
```

**Result:**

```proto
syntax = "proto3";

import "buf/validate/validate.proto";
import "google/protobuf/empty.proto";

package services.account.v1;

service AccountService {
  rpc AddAccount(AddAccountInput) returns (google.protobuf.Empty) {}
}

message AddAccountInputRole {
  enum Value {
    ADMIN = 0;
    VIEWER = 1;
  }
}

message AddAccountInput {
  int32 age = 1 [
    (buf.validate.field).int32 = {
      gte: 18,
      lt: 150
    }
  ];
  int64 balance = 2 [
    (buf.validate.field).int64 = {
      gte: 0
    }
  ];
  string handle = 3 [
    (buf.validate.field).string = {
      prefix: "@"
    }
  ];
  string id = 4 [
    (buf.validate.field).string = {
      uuid: true
    }
  ];
  optional string last_ip = 5 [
    (buf.validate.field).string = {
      ipv4: true
    }
  ];
  string plan = 6 [
    (buf.validate.field).string = {
      in: [
        "free",
        "pro"
      ]
    }
  ];
  AddAccountInputRole.Value role = 7 [
    (buf.validate.field).enum = {
      defined_only: true
    }
  ];
  repeated string tags = 8 [
    (buf.validate.field).repeated = {
      min_items: 1,
      max_items: 5,
      items: {
        string: {
          suffix: "!"
        }
      }
    }
  ];
  repeated int32 lucky_numbers = 9 [
    (buf.validate.field).repeated = {
      max_items: 3,
      items: {
        int32: {
          gt: 0
        }
      }
    },
    packed = true
  ];
  repeated string labels = 10 [
    (buf.validate.field).repeated = {
      max_items: 4,
      unique: true
    }
  ];
  map<string, uint32> quotas = 11 [
    (buf.validate.field).map = {
      keys: {
        string: {
          prefix: "q_"
        }
      },
      values: {
        uint32: {
          lte: 1000
        }
      }
    }
  ];
}
```


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#compatibility)

## Compatibility

### Zod

| Zod Type                | Interpreted as                                                     | Notice                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Primitif Types**      |                                                                    |                                                                                                                                                                      |
| `ZodString`             | `string`                                                           |                                                                                                                                                                      |
| `ZodStringFormat`       | `string`                                                           | `ipv4`, `ipv6`, `cidrv4`, `cidrv6`, `hostname`, `uuid`, `guid` and `ulid` become protovalidate rules.<br>Other formats are ignored, but can be handled by a transformer. |
| `ZodLiteral`            | `string`                                                           | String values become `string.const` or `string.in`.<br>Other values are ignored, but can be handled by a transformer.                                                |
| `ZodTemplateLiteral`    | `string`                                                           | Template is ignored, but can be handled by a transformer.                                                                                                            |
| `ZodNumber`             | `double`                                                           |                                                                                                                                                                      |
| `ZodNumberFormat`       | `int32`<br>`float32`<br>`float64`<br>`uint32`                      | The conversion result depends on the format of the `ZodNumberFormat`.<br>(Format `safeint` is interpreted as `int64`)                                                |
| `ZodBigInt`             | `int64`<br>`uint64`                                                | Depends on the format.                                                                                                                                               |
| `ZodBoolean`            | `bool`                                                             |                                                                                                                                                                      |
| ~~`ZodDate`~~           | Not handled                                                        | Use a `ZodCodec` with a `string` input and convert it to a JS `Date` instead.                                                                                        |
| **Structure Types**     |                                                                    |                                                                                                                                                                      |
| `ZodObject`             | `message Some {}`                                                  |                                                                                                                                                                      |
| `ZodEnum`               | `message Some { enum Value {} }`                                   | Wrapped in a message so two enums can share value names; a field references it as `Some.Value`.                                                                      |
| `ZodRecord`             | `map<{key type}, {value type}>`                                    | Not all Zod types are supported due to Proto limitations.<br>Keys can be a string or an integer format such as `z.int32()`, not `z.number()` nor a float.<br>Values can be any types except array or another map.             |
| ~~`ZodMap`~~            | Not handled                                                        | Use `ZodRecord` instead.                                                                                                                                             |
| `ZodArray`              | `repeated {}`                                                      | Not all Zod types are supported due to Proto limitations.<br>Elements can be any types except map, array or set.                                                     |
| `ZodSet`                | `repeated {}`                                                      | Not all Zod types are supported due to Proto limitations.<br>Elements can be any types except map, array or set.                                                     |
| **Other Types**         |                                                                    |                                                                                                                                                                      |
| `ZodOptional`           | `optional {some_type} my_field = 1`                                | Internally uses Zod's `safeParse` to determine if the schema is optional.<br>A map or a repeated field gets no label, protoc refuses a second one.                                                                                          |
| `ZodNonOptional`        | `{some_type} my_field = 1 [(buf.validate.field).required = true];` | Internally uses Zod's `safeParse` to determine if the schema is optional.<br>Only a message field outside a oneof gets it: protovalidate would reject the zero value of a scalar or an enum, an empty map or repeated field, and every unset option of a oneof.                                                                                            |
| `ZodIntersection`       | `message Some {}`                                                  | **Only works with `ZodObject`**<br>Uses the left `ZodObject` to extend the right one.                                                                                |
| `ZodPipe`               |                                                                    | The `ZodPipe` is transparent—it just passes through the input value depending on the direction (`IN` or `OUT`).                                                      |
| `ZodCodec`              |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodTransform`          |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodPrefault`           |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodLazy`               |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodCatch`              |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodReadonly`           |                                                                    | Same as `ZodPipe`.<br>                                                                                                                                               |
| `ZodDefault`            |                                                                    | Same as `ZodPipe`.<br>                                                                                                                                               |
| **Special Types**       |                                                                    |                                                                                                                                                                      |
| `ZodDiscriminatedUnion` | `oneof my_field {}`                                                | **Not all cases are handled; use `pz.oneOfUnion()`.**<br>This method builds a `ZodDiscriminatedUnion` that matches the `ts-proto` feature `oneof=unions-value` type.<br>Values cannot be a map, an array or a set. |
| ~~`ZodUnion`~~          | Not handled                                                        | Use `ZodOneOfUnion` instead.                                                                                                                                         |

**Note:** Other Zod types are not handled.

**Note on packed fields.** A repeated number, bool or enum field that carries an
option, such as a protovalidate rule, also gets `packed = true`: ts-proto would
otherwise write it unpacked. The wire format is the proto3 default either way.

**Note on type names.** A nested `ZodObject` or `ZodEnum` is named after its
parent and its key, singular for an array: `role` and `roles: z.array(...)` both
become `...Role`. Two different schemas that end up with the same name make
`zodToProto` and `zodToRuntime` throw. Name one of them explicitly:

```ts
import { setProtoMeta } from '@czfabrics/zod-to-proto'

roles: z.array(
    setProtoMeta(z.enum(['OWNER', 'GUEST']), {
        protoDefinitionName: 'AccessRole',
    })
),
```

### Proto3

| Feature                           | Type                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| File                              | `Proto3File`                                                                                                                                                                                                                                                                                                                           |
| Imports                           | `Proto3ImportedType`                                                                                                                                                                                                                                                                                                                   |
| RPC service                       | `Proto3RpcService`                                                                                                                                                                                                                                                                                                                     |
| RPC function                      | `Proto3RpcFunction`                                                                                                                                                                                                                                                                                                                    |
| Message                           | `Proto3Message`                                                                                                                                                                                                                                                                                                                        |
| Basic field                       | `Proto3MessageField`                                                                                                                                                                                                                                                                                                                   |
| OneOf field                       | `Proto3MessageOneOfField`                                                                                                                                                                                                                                                                                                              |
| Enum                              | `Proto3Enum`                                                                                                                                                                                                                                                                                                                           |
| Enum field                        | `Proto3EnumField`                                                                                                                                                                                                                                                                                                                      |
| Scalar type                       | `Proto3StringType`<br>`Proto3BoolType`<br>`Proto3Int32Type`<br>`Proto3Int64Type`<br>`Proto3UInt32Type`<br>`Proto3UInt64Type`<br>`Proto3SInt32Type`<br>`Proto3SInt64Type`<br>`Proto3Fixed32Type`<br>`Proto3Fixed64Type`<br>`Proto3SFixed32Type`<br>`Proto3SFixed64Type`<br>`Proto3DoubleType`<br>`Proto3FloatType`<br>`Proto3BytesType` |
| Repeated                          | `Proto3RepeatedType`                                                                                                                                                                                                                                                                                                                   |
| Map                               | `Proto3MapType`                                                                                                                                                                                                                                                                                                                        |
| Global option (like `deprecated`) | `Proto3GlobalType`                                                                                                                                                                                                                                                                                                                     |

### Protovalidate

| Annotation           | Type                            | Notice                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `buf.validate.field` | `Proto3ValidateFieldAnnotation` | Emitted from the Zod checks: `required`; number `gt`, `gte`, `lt`, `lte`; string `const`, `in`, `prefix`, `suffix`, `contains`, `ipv4`, `ipv6`, `ipv4_with_prefixlen`, `ipv6_with_prefixlen`, `hostname`, `uuid`, `ulid`; enum `defined_only`; repeated `min_items`, `max_items`, `unique` (sets), `items`; map `keys`, `values`.<br>An optional array or set never gets `min_items`. |
| `buf.validate.oneof` | `Proto3ValidateFieldAnnotation` | Only the `required` parameter is handled.                                                                                                                                                                                                                                                                                                                                             |

### Google

| Annotation/Type         | Type                   |
| ----------------------- | ---------------------- |
| `google.api.http`       | `Proto3HttpAnnotation` |
| `google.protobuf.Empty` | `Proto3Empty`          |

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

### Custom Type

```ts
import { Proto3ImportedType } from '@czfabrics/zod-to-proto'

export const Proto3Empty = {
    useType: () => {
        return Proto3ImportedType.new({
            importPath: 'google/protobuf/empty.proto',
            typeReference: 'google.protobuf.Empty',
        })
    },
} as const
```

### Void type

A function without `in` or `out` takes `google.protobuf.Empty` there. The
`protoVoidType` setting replaces it with any `Proto3ImportedType` or
`Proto3Message`, for both `zodToProto` and `zodToRuntime`:

```ts
zodToProto(<...>, {
    protoVoidType: Proto3ImportedType.new({
        importPath: 'acme/common/v1/void.proto',
        typeReference: 'acme.common.v1.Void',
    }),
})
```

`zodToRuntime` only resolves the `protobufjs` well-known google types: any other
imported type throws there, naming its import path.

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

### Custom Extension

```ts
import { Proto3Extension, Proto3ImportedType } from '@czfabrics/zod-to-proto'

export const Proto3ValidateFieldAnnotation = {
    useType: function () {
        return Proto3ImportedType.new({
            importPath: 'buf/validate/validate.proto',
            typeReference: 'buf.validate.field',
        })
    },
    useExtension: function (value: { required?: boolean }) {
        return Proto3Extension.new({
            key: this.useType(),
            value,
        })
    },
} as const
```

### Zod Conversion Transformer

This package allows you to write custom transformers to modify Protobuf definitions after converting from Zod schemas.

**Available transformers:**

- `ZodDeprecatedMessageConversionTransformer`
- `ZodMessageNameIncludedInFieldConversionTransformer`
- `ZodEnumNameIncludedInFieldConversionTransformer`
- `ZodMessageNameConversionTransformer`
- `ZodDeprecatedFieldConversionTransformer`
- `ZodRequiredPresenceFieldConversionTransformer`
- `ZodValidateRulesFieldConversionTransformer`
- `ZodPackedFieldConversionTransformer`
- `ZodDeprecatedOneOfFieldConversionTransformer`
- `ZodRequiredOneOfFieldConversionTransformer`
- `ZodDeprecatedEnumConversionTransformer`
- `ZodEnumNameConversionTransformer`

#### Writing a transformer

```ts
import {
    isZodSchemaDeprecated,
    Proto3Deprecated,
    WithMaybeZodPassthrough,
    ZodConversionContext,
    ZodMessageFieldConversionTransformer,
    ZodMessageFieldType,
    type ReadOnlyProto3MessageField,
} from '@czfabrics/zod-to-proto'

export class ZodDeprecatedFieldConversionTransformer implements ZodMessageFieldConversionTransformer {
    transform(
        context: ZodConversionContext,
        schema: WithMaybeZodPassthrough<ZodMessageFieldType>,
        protoDefinition: ReadOnlyProto3MessageField
    ): ReadOnlyProto3MessageField {
        const isDeprecated = isZodSchemaDeprecated(context, schema)

        if (!isDeprecated) {
            return protoDefinition
        }

        return protoDefinition.clone({
            extensions: [
                ...protoDefinition.extensions,
                Proto3Deprecated.useExtension(true),
            ],
        })
    }
}
```

#### Using a Transformer

```ts
zodToProto(
    <...>,
    {
        transformers: {
            message: [],
            messageField: [new ZodDeprecatedFieldConversionTransformer()],
            messageOneOfField: [],
            enum: [],
        },
    }
)
```


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#license)

## License
	
Licensed under [MIT](https://opensource.org/licenses/MIT).
