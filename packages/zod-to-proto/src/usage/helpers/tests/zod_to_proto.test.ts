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

    test('Testing that a message shared by prefixed functions takes their common prefix', async ({
        expect,
    }) => {
        const Todo = z.object({ id: z.string() })

        const result = zodToProto({
            packageName: 'services.todo.v1',
            typePrefix: 'Todo',
            services: [
                {
                    name: 'TodoService',
                    functions: [
                        {
                            name: 'CreateTodo',
                            typePrefix: 'CreateTodo',
                            out: MessageOut.new(z.object({ todo: Todo })),
                        },
                        {
                            name: 'ListTodos',
                            typePrefix: 'ListTodos',
                            out: MessageOut.new(z.object({ todos: z.array(Todo) })),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('message TodoCreateTodoOutput {')
        expect(result).toContain('message TodoListTodosOutput {')
        expect(result).toContain('message TodoOutputTodo {')
        expect(result).toContain('repeated TodoOutputTodo todos = 1;')
    })

    test('Testing that a message used as an rpc message and as a field keeps one name', async ({
        expect,
    }) => {
        const Todo = z.object({ id: z.string() })

        const result = zodToProto({
            packageName: 'services.todo.v1',
            services: [
                {
                    name: 'TodoService',
                    functions: [
                        { name: 'GetTodo', out: MessageOut.new(Todo) },
                        {
                            name: 'ListTodos',
                            out: MessageOut.new(z.object({ todos: z.array(Todo) })),
                        },
                    ],
                },
            ],
        })

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain(
            'rpc GetTodo(google.protobuf.Empty) returns (GetTodoOutput)'
        )
        expect(result).toContain('repeated GetTodoOutput todos = 1;')
    })

    test('Testing that a definition name survives a second conversion', async ({
        expect,
    }) => {
        const Todo = setProtoMeta(z.object({ id: z.string() }), {
            protoDefinitionName: 'Todo',
        })

        const convert = () =>
            zodToProto({
                packageName: 'services.todo.v1',
                services: [
                    {
                        name: 'TodoService',
                        functions: [
                            {
                                name: 'ListTodos',
                                out: MessageOut.new(z.object({ todos: z.array(Todo) })),
                            },
                        ],
                    },
                ],
            })

        convert()

        expect(convert()).toContain('repeated Todo todos = 1;')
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

describe('Protovalidate rules', () => {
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

    test('Testing number bounds', async ({ expect }) => {
        const result = convert(z.object({ age: z.int32().gte(0).lt(150) }))

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain(
            '    (buf.validate.field).int32 = {\n      gte: 0,\n      lt: 150\n    }'
        )
    })

    test('Testing bigint bounds', async ({ expect }) => {
        const result = convert(z.object({ count: z.int64().gt(10n) }))

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('(buf.validate.field).int64 = {\n      gt: 10\n    }')
    })

    test('Testing string formats and an escaped prefix', async ({ expect }) => {
        const result = convert(
            z.object({
                id: z.uuid(),
                net: z.cidrv6(),
                code: z.string().startsWith('A"\\'),
            })
        )

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('uuid: true')
        expect(result).toContain('ipv6_with_prefixlen: true')
        expect(result).toContain('prefix: "A\\"\\\\"')
    })

    test('Testing string literals', async ({ expect }) => {
        const result = convert(z.object({ kind: z.literal(['a', 'b']) }))

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('in: [\n        "a",\n        "b"\n      ]')
    })

    test('Testing enum defined_only', async ({ expect }) => {
        const result = convert(z.object({ role: z.enum(['ADMIN', 'VIEWER']) }))

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain(
            '(buf.validate.field).enum = {\n      defined_only: true\n    }'
        )
    })

    test('Testing repeated sizes and items', async ({ expect }) => {
        const result = convert(
            z.object({ tags: z.array(z.string().endsWith('!')).min(1).max(3) })
        )

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('min_items: 1')
        expect(result).toContain('max_items: 3')
        expect(result).toContain('items: {\n        string: {\n          suffix: "!"')
    })

    test('Testing that an optional repeated field gets no min_items', async ({
        expect,
    }) => {
        const result = convert(z.object({ tags: z.array(z.string()).min(1).optional() }))

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).not.toContain('min_items')
    })

    test('Testing that a set is unique', async ({ expect }) => {
        const result = convert(z.object({ ids: z.set(z.int32()) }))

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).toContain('unique: true')
    })

    test('Testing that a packable repeated field with an option is marked packed', async ({
        expect,
    }) => {
        const result = convert(
            z.object({
                ruled: z.array(z.int32()).max(3),
                plain: z.array(z.int32()),
                names: z.array(z.string()).max(3),
            })
        )

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result.match(/packed = true/g)).toHaveLength(1)
        expect(result).toMatch(
            /repeated int32 ruled = 1 \[\n(?:.*\n)*? {4}packed = true\n {2}\];/
        )
        expect(result).toContain('  repeated int32 plain = 2;')
    })

    test('Testing that contradictory bounds are dropped', async ({ expect }) => {
        const result = convert(z.object({ bounds: z.number().gt(10).lt(5) }))

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).not.toContain('(buf.validate.field).double')
    })

    test('Testing that a plain string gets no rule', async ({ expect }) => {
        const result = convert(z.object({ name: z.string() }))

        expect(() => compileWithProtoc(result)).not.toThrow()
        expect(result).not.toContain('(buf.validate.field).string')
    })
})
