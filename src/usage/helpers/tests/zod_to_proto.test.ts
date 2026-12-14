import { Proto3Deprecated } from '#plugin/types/global'
import { Proto3HttpAnnotation } from '#plugin/types/google_api_annotations'
import { compileWithProtoc } from '#usage/helpers/tests/readme_cases_reference'
import { zodToProto } from '#usage/helpers/zod_to_proto'
import { MessageIn, MessageOut, UnscopedMessage } from '#usage/types/messages'
import { pz } from '#zod/helpers/zod_one_of_union'
import { setProtoMeta } from '#zod_converter/helpers/registry'
import { describe, test } from 'vitest'
import z from 'zod'

type TaskSchemaParams = {
    name: string
    target: readonly string[]
}

const getTaskSchema = function <const TParams extends TaskSchemaParams>(params: TParams) {
    const entries = params.target.map((entityName) => {
        return [
            entityName,
            setProtoMeta(
                z.object({
                    externalId: z.string().nonempty(),
                }),
                {
                    protoConversionId: `task_external_entity_${entityName}_schema`,
                }
            ),
        ]
    })

    const shape = Object.fromEntries(entries)
    const target = z.object(shape)

    return z.object({
        name: z.literal(params.name),
        target,
    })
}

export const SynchronizationTaskEnum = {
    SYNCHRONIZE_USERS: 'synchronizeUsers',
    CREATE_WORKSPACE: 'createWorkspace',
    UPDATE_WORKSPACE: 'updateWorkspace',
} as const

export const SynchronizeUsersTaskSchema = getTaskSchema({
    name: SynchronizationTaskEnum.SYNCHRONIZE_USERS,
    target: ['workspace'],
})

export const CreateWorkspaceTaskSchema = getTaskSchema({
    name: SynchronizationTaskEnum.CREATE_WORKSPACE,
    target: ['credential', 'workspace'],
})

export const UpdateWorkspaceTaskSchema = getTaskSchema({
    name: SynchronizationTaskEnum.UPDATE_WORKSPACE,
    target: ['credential', 'workspace'],
})

export const SynchronizationTaskOrGroupExternalUnionWithGroupSchema = pz.oneOfUnion([
    [
        SynchronizationTaskEnum.SYNCHRONIZE_USERS,
        SynchronizeUsersTaskSchema.omit({ name: true }),
    ],
    [
        SynchronizationTaskEnum.CREATE_WORKSPACE,
        CreateWorkspaceTaskSchema.omit({ name: true }),
    ],
    [
        SynchronizationTaskEnum.UPDATE_WORKSPACE,
        UpdateWorkspaceTaskSchema.omit({ name: true }),
    ],
])

describe('`zodToProto` test suite', () => {
    test("Testing basic usage (unscoped message with 'in' direction)", async ({
        expect,
    }) => {
        const isoStringToDateSchema = z.codec(z.iso.datetime(), z.date(), {
            decode: (isoString) => new Date(isoString),
            encode: (date) => date.toISOString(),
        })

        const User = z.object({
            id: z.int64(),
            fullName: z.string().optional(),
            role: z.enum(['ADMIN', 'VIEWER']),
            createdAt: isoStringToDateSchema,
        })

        const result = zodToProto({
            syntax: 'proto3',
            packageName: 'services.authentication.v1',
            services: [],
            unscopedMessages: {
                user: UnscopedMessage.new('IN', User),
            },
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test("Testing basic usage (unscoped message with 'out' direction)", async ({
        expect,
    }) => {
        const dateToIsoStringSchema = z.codec(z.date(), z.iso.datetime(), {
            decode: (date) => date.toISOString(),
            encode: (isoString) => new Date(isoString),
        })

        const User = z.object({
            id: z.int64(),
            fullName: z.string().optional(),
            role: z.enum(['ADMIN', 'VIEWER']),
            createdAt: dateToIsoStringSchema,
        })

        const result = zodToProto({
            syntax: 'proto3',
            packageName: 'services.authentication.v1',
            services: [],
            unscopedMessages: {
                user: UnscopedMessage.new('OUT', User),
            },
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing gRPC Service usage', async ({ expect }) => {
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

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing gRPC Service with gRPC gateway annotations usage', async ({
        expect,
    }) => {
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

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing type prefix usage', async ({ expect }) => {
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

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing extension usage', async ({ expect }) => {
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

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing that string option values are escaped', async ({ expect }) => {
        const result = zodToProto({
            syntax: 'proto3',
            packageName: 'services.user.v1',
            services: [
                {
                    name: 'UserService',
                    functions: [
                        {
                            name: 'GetUsers',
                            out: MessageOut.new(z.object({ id: z.int64() })),
                            extensions: [
                                Proto3HttpAnnotation.useExtension({
                                    get: '/users/"quoted"\\path\nnext',
                                }),
                            ],
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('"/users/\\"quoted\\"\\\\path\\nnext"')
    })

    test('Testing complex usage', async ({ expect }) => {
        const PostAsyncTasksInputDtoSchema = z.object({
            tasks: z
                .array(
                    z.object({
                        task: SynchronizationTaskOrGroupExternalUnionWithGroupSchema,
                    })
                )
                .min(1),
        })

        const result = zodToProto({
            syntax: 'proto3',
            packageName: 'services.synchronization.v1',
            services: [
                {
                    name: 'SynchronizationService',
                    functions: [
                        {
                            name: 'PostAsyncTasks',
                            in: MessageIn.new(PostAsyncTasksInputDtoSchema),
                            inStream: false,
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing with map dynamic type', async ({ expect }) => {
        const AccessMappingSchema = z.record(
            z.string().pipe(z.enum(['READ_USER', 'UPDATE_USER', 'DELETER_USER'])),
            z.object({
                can: z.boolean(),
            })
        )

        const result = zodToProto({
            syntax: 'proto3',
            packageName: 'services.user.v1',
            services: [
                {
                    name: 'UserService',
                    functions: [
                        {
                            name: 'PostAccesses',
                            in: MessageIn.new(
                                z.object({
                                    accesses: AccessMappingSchema,
                                })
                            ),
                            inStream: false,
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing type prefix (method only)', async ({ expect }) => {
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
                            typePrefix: 'GetUsers',
                            out: MessageOut.new(
                                z.object({
                                    users: z.array(User),
                                })
                            ),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing property override (proto meta) for message => protoConversionId & protoDefinitionName', async ({
        expect,
    }) => {
        const User = z.object({
            id: z.int64(),
            fullName: z.string().optional(),
            role: z.enum(['ADMIN', 'VIEWER']),
            supervisor1: setProtoMeta(
                z.object({
                    id: z.int64(),
                    fullName: z.string().optional(),
                    role: z.enum(['ADMIN', 'VIEWER']),
                }),
                {
                    protoDefinitionName: 'Sup',
                    protoConversionId: 'test',
                }
            ),
            supervisor2: setProtoMeta(
                z.object({
                    id: z.int64(),
                    fullName: z.string().optional(),
                    role: z.enum(['ADMIN', 'VIEWER']),
                }),
                {
                    protoDefinitionName: 'Sup',
                    protoConversionId: 'test',
                }
            ),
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
                            out: MessageOut.new(
                                z.object({
                                    users: z.array(User),
                                })
                            ),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing property override (proto meta) for message => protoConversionId', async ({
        expect,
    }) => {
        const User = z.object({
            id: z.int64(),
            fullName: z.string().optional(),
            role: z.enum(['ADMIN', 'VIEWER']),
            supervisor1: setProtoMeta(
                z.object({
                    id: z.int64(),
                    fullName: z.string().optional(),
                    role: z.enum(['ADMIN', 'VIEWER']),
                }),
                {
                    protoConversionId: 'test',
                }
            ),
            supervisor2: setProtoMeta(
                z.object({
                    id: z.int64(),
                    fullName: z.string().optional(),
                    role: z.enum(['ADMIN', 'VIEWER']),
                }),
                {
                    protoConversionId: 'test',
                }
            ),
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
                            typePrefix: 'GetUsers',
                            out: MessageOut.new(
                                z.object({
                                    users: z.array(User),
                                })
                            ),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing property override (proto meta) for enum => protoConversionId & protoDefinitionName', async ({
        expect,
    }) => {
        const User = z.object({
            id: z.int64(),
            fullName: z.string().optional(),
            role: setProtoMeta(z.enum(['ADMIN', 'VIEWER']), {
                protoDefinitionName: 'role',
                protoConversionId: 'test',
            }),
            supervisor1: z.object({
                id: z.int64(),
                fullName: z.string().optional(),
                role: setProtoMeta(z.enum(['ADMIN', 'VIEWER']), {
                    protoDefinitionName: 'role',
                    protoConversionId: 'test',
                }),
            }),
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
                            out: MessageOut.new(
                                z.object({
                                    users: z.array(User),
                                })
                            ),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing property override (proto meta) for enum => protoConversionId', async ({
        expect,
    }) => {
        const User = z.object({
            id: z.int64(),
            fullName: z.string().optional(),
            role: setProtoMeta(z.enum(['ADMIN', 'VIEWER']), {
                protoConversionId: 'test',
            }),
            supervisor1: z.object({
                id: z.int64(),
                fullName: z.string().optional(),
                role: setProtoMeta(z.enum(['ADMIN', 'VIEWER']), {
                    protoConversionId: 'test',
                }),
            }),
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
                            typePrefix: 'GetUsers',
                            out: MessageOut.new(
                                z.object({
                                    users: z.array(User),
                                })
                            ),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toMatchSnapshot('result')
    })

    test('Testing that a one of annotation brings its import', async ({ expect }) => {
        const result = zodToProto({
            syntax: 'proto3',
            packageName: 'services.user.v1',
            services: [
                {
                    name: 'UserService',
                    functions: [
                        {
                            name: 'PostTasks',
                            in: MessageIn.new(
                                z.object({
                                    task: pz.oneOfUnion([
                                        ['label', z.string().optional()],
                                        ['count', z.int().optional()],
                                    ]),
                                })
                            ),
                            inStream: false,
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('import "buf/validate/validate.proto";')
        expect(result).toMatchSnapshot('result')
    })

    test('Testing that two enums converting to the same name are rejected', async ({
        expect,
    }) => {
        const Input = z.object({
            role: z.enum(['ADMIN', 'VIEWER']),
            roles: z.array(z.enum(['ADMIN', 'VIEWER'])),
        })

        expect(() =>
            zodToProto({
                packageName: 'services.user.v1',
                services: [
                    {
                        name: 'UserService',
                        functions: [{ name: 'GetUsers', in: MessageIn.new(Input) }],
                    },
                ],
            })
        ).toThrowError(/"GetUsersInputRole".*protoDefinitionName/)
    })

    test('Testing that two messages converting to the same name are rejected', async ({
        expect,
    }) => {
        const Input = z.object({
            target: z.object({ id: z.string() }),
            targets: z.array(z.object({ name: z.string() })),
        })

        expect(() =>
            zodToProto({
                packageName: 'services.user.v1',
                services: [
                    {
                        name: 'UserService',
                        functions: [{ name: 'GetUsers', in: MessageIn.new(Input) }],
                    },
                ],
            })
        ).toThrowError(/"GetUsersInputTarget".*protoDefinitionName/)
    })

    test('Testing that a definition name resolves a name collision', async ({
        expect,
    }) => {
        const Input = z.object({
            role: z.enum(['ADMIN', 'VIEWER']),
            roles: z.array(
                setProtoMeta(z.enum(['OWNER', 'GUEST']), {
                    protoDefinitionName: 'AccessRole',
                })
            ),
        })

        const result = zodToProto({
            packageName: 'services.user.v1',
            services: [
                {
                    name: 'UserService',
                    functions: [{ name: 'GetUsers', in: MessageIn.new(Input) }],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('message GetUsersInputRole {')
        expect(result).toContain('message AccessRole {')
    })

    test('Testing that a key not surviving the snake case round trip is rejected', async ({
        expect,
    }) => {
        const convert = (input: z.ZodObject) =>
            zodToProto({
                packageName: 'services.user.v1',
                services: [
                    {
                        name: 'UserService',
                        functions: [{ name: 'GetUsers', in: MessageIn.new(input) }],
                    },
                ],
            })

        expect(() => convert(z.object({ userID: z.string() }))).toThrowError(
            /"userID".*"user_id".*"userId"/
        )
        expect(() => convert(z.object({ full_name: z.string() }))).toThrowError(
            /"full_name"/
        )
        expect(() =>
            convert(z.object({ task: pz.oneOfUnion([['syncHTTP', z.string()]]) }))
        ).toThrowError(/"syncHTTP"/)
        expect(() => convert(z.object({ field_1: z.string() }))).toThrowError(
            /"field_1" should be "field1"/
        )
        expect(() =>
            convert(z.object({ field1: z.string(), address2Line: z.string() }))
        ).not.toThrow()
    })

    test('Testing that a nested repeated element is rejected', async ({ expect }) => {
        const convert = (input: z.ZodObject) =>
            zodToProto({
                packageName: 'services.user.v1',
                services: [
                    {
                        name: 'UserService',
                        functions: [{ name: 'GetUsers', in: MessageIn.new(input) }],
                    },
                ],
            })

        expect(() =>
            convert(z.object({ rows: z.array(z.array(z.string())) }))
        ).toThrowError(/should be one of/)
        expect(() =>
            convert(z.object({ rows: z.set(z.array(z.string())) }))
        ).toThrowError(/should be one of/)
    })

    test('Testing that a floating point map key is rejected', async ({ expect }) => {
        const convert = (input: z.ZodObject) =>
            zodToProto({
                packageName: 'services.user.v1',
                services: [
                    {
                        name: 'UserService',
                        functions: [{ name: 'GetUsers', in: MessageIn.new(input) }],
                    },
                ],
            })

        expect(() =>
            convert(z.object({ scores: z.record(z.number(), z.string()) }))
        ).toThrowError(/map key cannot be a double/)
        expect(() =>
            convert(z.object({ scores: z.record(z.float32(), z.string()) }))
        ).toThrowError(/map key cannot be a float/)
        expect(() =>
            convert(z.object({ scores: z.record(z.int32(), z.string()) }))
        ).not.toThrow()
    })

    test('Testing that an optional map is written without a label', async ({
        expect,
    }) => {
        const result = zodToProto({
            packageName: 'services.user.v1',
            services: [
                {
                    name: 'UserService',
                    functions: [
                        {
                            name: 'GetUsers',
                            in: MessageIn.new(
                                z.object({
                                    scores: z.record(z.string(), z.string()).optional(),
                                })
                            ),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('  map<string, string> scores = 1;')
        expect(result).not.toContain('optional map')
    })

    test('Testing that an optional repeated field is written without a second label', async ({
        expect,
    }) => {
        const result = zodToProto({
            packageName: 'services.user.v1',
            services: [
                {
                    name: 'UserService',
                    functions: [
                        {
                            name: 'GetUsers',
                            in: MessageIn.new(
                                z.object({ tags: z.array(z.string()).optional() })
                            ),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('  repeated string tags = 1;')
        expect(result).not.toContain('optional repeated')
    })

    test('Testing that a map or a repeated oneof member is rejected', async ({
        expect,
    }) => {
        const convert = (input: z.ZodObject) =>
            zodToProto({
                packageName: 'services.user.v1',
                services: [
                    {
                        name: 'UserService',
                        functions: [{ name: 'GetUsers', in: MessageIn.new(input) }],
                    },
                ],
            })

        expect(() =>
            convert(
                z.object({
                    target: pz.oneOfUnion([
                        ['tags', z.array(z.string())],
                        ['name', z.string()],
                    ]),
                })
            )
        ).toThrowError(/should be one of/)
        expect(() =>
            convert(
                z.object({
                    target: pz.oneOfUnion([
                        ['scores', z.record(z.string(), z.string())],
                        ['name', z.string()],
                    ]),
                })
            )
        ).toThrowError(/should be one of/)
    })

    test('Testing that deprecated is written as the built-in option', async ({
        expect,
    }) => {
        const Input = z.object({
            name: z.string().meta({ deprecated: true }),
            role: z.enum(['ADMIN', 'VIEWER']).meta({ deprecated: true }),
            target: z.object({ id: z.string() }).meta({ deprecated: true }),
            task: pz
                .oneOfUnion([
                    ['byId', z.string()],
                    ['byName', z.string()],
                ])
                .meta({ deprecated: true }),
        })

        const result = zodToProto({
            packageName: 'services.user.v1',
            services: [
                {
                    name: 'UserService',
                    functions: [{ name: 'GetUsers', in: MessageIn.new(Input) }],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).not.toContain('(deprecated)')
        expect(result.match(/^ +option deprecated = true;$/gm)).toHaveLength(2)
        expect(result.match(/^ +deprecated = true,?$/gm)).toHaveLength(5)
        expect(result).toMatch(/oneof task \{\n(?! +option deprecated)/)
    })
})
