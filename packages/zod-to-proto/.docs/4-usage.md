## Usage

### Basic

```ts
import { UnscopedMessage, zodToProto } from '{{ pkg.name }}'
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
import { MessageOut, zodToProto } from '{{ pkg.name }}'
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
import { MessageIn, zodToRuntime } from '{{ pkg.name }}'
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
import { MessageIn, zodToRuntime } from '{{ pkg.name }}'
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
import { RpcServer, RpcService, type RpcMiddleware } from '{{ pkg.name }}'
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
import { zodToProto } from '{{ pkg.name }}'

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
import { RpcClient, RpcContract, RpcServer, RpcService } from '{{ pkg.name }}'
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
import { MessageIn, Proto3HttpAnnotation, zodToProto } from '{{ pkg.name }}'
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
import { MessageOut, zodToProto } from '{{ pkg.name }}'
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
import { UnscopedMessage, zodToProto } from '{{ pkg.name }}'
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
import { CheckZodSchemaCompatibility, ZodPassthroughDirection } from '{{ pkg.name }}'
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
} from '{{ pkg.name }}'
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
import { MessageIn, zodToProto } from '{{ pkg.name }}'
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
