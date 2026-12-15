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

### Type prefix of a shared message

A message shared by functions or services with different prefixes takes only
the prefix they have in common: `Member`, shared by two functions of
`MemberService`, keeps the file and service prefixes, and `Audit`, shared by
both services, keeps only the file prefix.

```ts
import { MessageOut, zodToProto } from '{{ pkg.name }}'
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
