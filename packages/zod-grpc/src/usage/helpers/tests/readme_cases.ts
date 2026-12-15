import {
    MessageIn,
    MessageOut,
    Proto3Deprecated,
    Proto3HttpAnnotation,
    type Proto3RawFile,
    UnscopedMessage,
    type ZodPassthroughDirection,
} from '@czfabrics/zod-to-proto'
import z from 'zod'
import type { SomeType } from 'zod/v4/core'

export type ReadmeMessageSample = {
    typeName: string
    direction: ZodPassthroughDirection
    schema: SomeType
    value: unknown
}

export type ReadmeCallSample = {
    serviceName: string
    methodName: string
    request: unknown
    receivedRequest: unknown
    handlerResponses: readonly unknown[]
    responses: readonly unknown[]
}

export type ReadmeCase = {
    name: string
    raw: Proto3RawFile
    messages: readonly ReadmeMessageSample[]
    calls: readonly ReadmeCallSample[]
}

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

const PostUsersInput = z.object({
    fullName: z.string(),
    role: z.enum(['ADMIN', 'VIEWER']),
})

const UserWithCreatedAtOut = z.object({
    createdAt: z.codec(z.date(), z.iso.datetime(), {
        decode: (date) => date.toISOString(),
        encode: (isoString) => new Date(isoString),
    }),
})

const UserWithCreatedAtIn = z.object({
    createdAt: z.codec(z.iso.datetime(), z.date(), {
        decode: (isoString) => new Date(isoString),
        encode: (date) => date.toISOString(),
    }),
})

const ADA = { id: 1n, fullName: 'Ada', role: 'ADMIN' }
const GRACE = { id: 2n ** 60n, role: 'VIEWER' }

const basic: ReadmeCase = {
    name: 'Basic',
    raw: {
        syntax: 'proto3',
        packageName: 'services.authentication.v1',
        services: [],
        unscopedMessages: {
            user: UnscopedMessage.new('OUT', User),
        },
    },
    messages: [
        {
            typeName: 'services.authentication.v1.User',
            direction: 'OUT',
            schema: User,
            value: ADA,
        },
        {
            typeName: 'services.authentication.v1.User',
            direction: 'OUT',
            schema: User,
            value: GRACE,
        },
    ],
    calls: [],
}

const grpcService: ReadmeCase = {
    name: 'gRPC Service',
    raw: {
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
    },
    messages: [],
    calls: [
        {
            serviceName: 'services.user.v1.UserService',
            methodName: 'GetUsers',
            request: {},
            receivedRequest: {},
            handlerResponses: [{ users: [ADA] }, { users: [GRACE, ADA] }],
            responses: [{ users: [ADA] }, { users: [GRACE, ADA] }],
        },
    ],
}

const grpcRuntime: ReadmeCase = {
    name: 'gRPC runtime',
    raw: {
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
    },
    messages: [],
    calls: [
        {
            serviceName: 'services.user.v1.UserService',
            methodName: 'PostUsers',
            request: { fullName: 'Ada', role: 'VIEWER' },
            receivedRequest: { fullName: 'Ada', role: 'VIEWER' },
            handlerResponses: [{}],
            responses: [{}],
        },
    ],
}

const gatewayAnnotations: ReadmeCase = {
    name: 'gRPC Service with gRPC gateway annotations',
    raw: {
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
    },
    messages: [],
    calls: [
        {
            serviceName: 'services.user.v1.UserService',
            methodName: 'AddUser',
            request: { user: { fullName: 'Ada', role: 'ADMIN' } },
            receivedRequest: { user: { fullName: 'Ada', role: 'ADMIN' } },
            handlerResponses: [{}],
            responses: [{}],
        },
    ],
}

const typePrefix: ReadmeCase = {
    name: 'Type prefix',
    raw: {
        syntax: 'proto3',
        packageName: 'services.user.v1',
        typePrefix: 'UserPackage',
        services: [
            {
                name: 'UserService',
                typePrefix: 'UserService',
                functions: [
                    {
                        name: 'GetUsers',
                        typePrefix: 'GetUsers',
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
    },
    messages: [],
    calls: [
        {
            serviceName: 'services.user.v1.UserService',
            methodName: 'GetUsers',
            request: {},
            receivedRequest: {},
            handlerResponses: [{ users: [ADA] }],
            responses: [{ users: [ADA] }],
        },
        {
            serviceName: 'services.user.v1.UserService2',
            methodName: 'GetUsers',
            request: {},
            receivedRequest: {},
            handlerResponses: [{ users: [GRACE] }],
            responses: [{ users: [GRACE] }],
        },
    ],
}

const Member = z.object({ id: z.string() })
const Audit = z.object({ by: z.string() })

const sharedTypePrefix: ReadmeCase = {
    name: 'Type prefix of a shared message',
    raw: {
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
    },
    messages: [],
    calls: [
        {
            serviceName: 'services.team.v1.MemberService',
            methodName: 'GetMember',
            request: {},
            receivedRequest: {},
            handlerResponses: [{ member: { id: '42' }, audit: { by: 'Ada' } }],
            responses: [{ member: { id: '42' }, audit: { by: 'Ada' } }],
        },
        {
            serviceName: 'services.team.v1.MemberService',
            methodName: 'ListMembers',
            request: {},
            receivedRequest: {},
            handlerResponses: [{ members: [{ id: '42' }, { id: '43' }] }],
            responses: [{ members: [{ id: '42' }, { id: '43' }] }],
        },
        {
            serviceName: 'services.team.v1.AuditService',
            methodName: 'GetAudit',
            request: {},
            receivedRequest: {},
            handlerResponses: [{ audit: { by: 'Grace' } }],
            responses: [{ audit: { by: 'Grace' } }],
        },
    ],
}

const enforcedTypecheck: ReadmeCase = {
    name: 'Enforced typecheck',
    raw: {
        syntax: 'proto3',
        packageName: 'services.authentification.v1',
        services: [],
        unscopedMessages: {
            user: UnscopedMessage.safeNew('OUT', User),
            user3: UnscopedMessage.safeNew('OUT', UserWithCreatedAtOut),
            user4: UnscopedMessage.safeNew('IN', UserWithCreatedAtIn),
        },
    },
    messages: [
        {
            typeName: 'services.authentification.v1.User',
            direction: 'OUT',
            schema: User,
            value: ADA,
        },
        {
            typeName: 'services.authentification.v1.User3',
            direction: 'OUT',
            schema: UserWithCreatedAtOut,
            value: { createdAt: '2026-12-14T10:00:00.000Z' },
        },
        {
            typeName: 'services.authentification.v1.User4',
            direction: 'IN',
            schema: UserWithCreatedAtIn,
            value: { createdAt: '2026-12-14T10:00:00.000Z' },
        },
    ],
    calls: [],
}

const extension: ReadmeCase = {
    name: 'Extension',
    raw: {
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
                            Proto3HttpAnnotation.useExtension({
                                get: '/users',
                            }),
                        ],
                    },
                ],
                extensions: [Proto3Deprecated.useExtension(true)],
            },
        ],
    },
    messages: [],
    calls: [
        {
            serviceName: 'services.authentification.v1.UserService',
            methodName: 'GetUsers',
            request: {},
            receivedRequest: {},
            handlerResponses: [{ users: [] }, { users: [GRACE] }],
            responses: [{ users: [] }, { users: [GRACE] }],
        },
    ],
}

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

const protovalidateRules: ReadmeCase = {
    name: 'Protovalidate rules',
    raw: {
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
    },
    messages: [
        {
            typeName: 'services.account.v1.AddAccountInput',
            direction: 'IN',
            schema: AddAccountInput,
            value: {
                age: 36,
                balance: 2n ** 60n,
                handle: '@ada',
                id: '0b8e2c3a-5f1d-4c6e-9a7b-3d2f1e0c9b8a',
                lastIp: '10.0.0.1',
                plan: 'pro',
                role: 'ADMIN',
                tags: ['first!'],
                luckyNumbers: [7, 13],
                labels: new Set(['vip', 'beta']),
                quotas: { q_disk: 500 },
            },
        },
    ],
    calls: [],
}

export const README_CASES: readonly ReadmeCase[] = [
    basic,
    grpcService,
    grpcRuntime,
    gatewayAnnotations,
    typePrefix,
    sharedTypePrefix,
    enforcedTypecheck,
    extension,
    protovalidateRules,
]
