<!-- ⚠️ This README has been generated from the file(s) ".blueprint.md" ⚠️--><h1 align="center">@czfabrics/zod-to-proto</h1>
<p align="center">
		<a href="https://npmcharts.com/compare/@czfabrics/zod-to-proto?minimal=true"><img alt="Downloads per month" src="https://img.shields.io/npm/dm/@czfabrics/zod-to-proto.svg" height="20"/></a>
<a href="https://www.npmjs.com/package/@czfabrics/zod-to-proto"><img alt="NPM Version" src="https://img.shields.io/npm/v/@czfabrics/zod-to-proto.svg" height="20"/></a>
<a href="https://github.com/czfabrics/protozod/graphs/commit-activity"><img alt="Maintained" src="https://img.shields.io/badge/Maintained%3F-yes-green.svg" height="20"/></a>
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
	* [gRPC Service with gRPC gateway annotations](#grpc-service-with-grpc-gateway-annotations)
	* [Type prefix](#type-prefix)
	* [Type prefix of a shared message](#type-prefix-of-a-shared-message)
	* [Enforced typecheck](#enforced-typecheck)
	* [Extension](#extension)
	* [Protovalidate rules](#protovalidate-rules)
* [Compatibility](#compatibility)
	* [Zod](#zod)
	* [Proto3](#proto3)
	* [Protovalidate](#protovalidate)
	* [Google](#google)
* [Plugin](#plugin)
	* [Custom Type](#custom-type)
	* [Void type](#void-type)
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

To serve or call these services without a `.proto` file, see
[`@czfabrics/zod-grpc`](https://github.com/czfabrics/protozod/tree/develop/packages/zod-grpc#readme).


[![-----------------------------------------------------](https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/dark.png)](#installation)

## Installation

### Bun

```sh
bun add @czfabrics/zod-to-proto@0.3.0-beta.2
```

### Yarn

```sh
yarn add @czfabrics/zod-to-proto@0.3.0-beta.2
```

### NPM

```sh
npm install @czfabrics/zod-to-proto@0.3.0-beta.2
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

### Type prefix of a shared message

A message shared by functions or services with different prefixes takes only
the prefix they have in common: `Member`, shared by two functions of
`MemberService`, keeps the file and service prefixes, and `Audit`, shared by
both services, keeps only the file prefix.

```ts
import { MessageOut, zodToProto } from '@czfabrics/zod-to-proto'
import z from 'zod'

const Member = z.object({ id: z.string() })
const Audit = z.object({ by: z.string() })

const result = zodToProto({
    syntax: 'proto3',
    packageName: 'services.team.v1',
    typePrefix: 'Team',
    services: [
        {
            name: 'MemberService',
            typePrefix: 'Members',
            functions: [
                {
                    name: 'GetMember',
                    typePrefix: 'GetMember',
                    out: MessageOut.new(z.object({ member: Member, audit: Audit })),
                },
                {
                    name: 'ListMembers',
                    typePrefix: 'ListMembers',
                    out: MessageOut.new(z.object({ members: z.array(Member) })),
                },
            ],
        },
        {
            name: 'AuditService',
            typePrefix: 'Audits',
            functions: [
                {
                    name: 'GetAudit',
                    typePrefix: 'GetAudit',
                    out: MessageOut.new(z.object({ audit: Audit })),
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

package services.team.v1;

service MemberService {
  rpc GetMember(google.protobuf.Empty) returns (TeamMembersGetMemberOutput) {}
  rpc ListMembers(google.protobuf.Empty) returns (TeamMembersListMembersOutput) {}
}

service AuditService {
  rpc GetAudit(google.protobuf.Empty) returns (TeamAuditsGetAuditOutput) {}
}

message TeamOutputAudit {
  string by = 1;
}

message TeamAuditsGetAuditOutput {
  TeamOutputAudit audit = 1 [
    (buf.validate.field).required = true
  ];
}

message TeamMembersOutputMember {
  string id = 1;
}

message TeamMembersListMembersOutput {
  repeated TeamMembersOutputMember members = 1;
}

message TeamMembersGetMemberOutput {
  TeamMembersOutputMember member = 1 [
    (buf.validate.field).required = true
  ];
  TeamOutputAudit audit = 2 [
    (buf.validate.field).required = true
  ];
}
```

A nested message is named after its parent before the prefix: with a function
prefix, the parent is `Output`, hence `TeamMembersOutputMember`. Name it with
`setProtoMeta(Member, { protoDefinitionName: 'Member' })` to get
`TeamMembersMember`.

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
`zodToProto` throw. Name one of them explicitly:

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
`Proto3Message`:

```ts
zodToProto(<...>, {
    protoVoidType: Proto3ImportedType.new({
        importPath: 'acme/common/v1/void.proto',
        typeReference: 'acme.common.v1.Void',
    }),
})
```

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
