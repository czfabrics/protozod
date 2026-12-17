import {
    PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES,
    Proto3RuntimeDefaultAbsentValueStrategy,
} from '#proto3_runtime/classes/proto3_runtime_default_absent_value_strategy'
import { Proto3RuntimeEnumResolver } from '#proto3_runtime/classes/proto3_runtime_enum_resolver'
import { Proto3RuntimeMessageResolver } from '#proto3_runtime/classes/proto3_runtime_message_resolver'
import {
    Proto3BoolType,
    Proto3BytesType,
    Proto3Enum,
    Proto3EnumField,
    Proto3Int32Type,
    Proto3Int64Type,
    Proto3MapType,
    Proto3Message,
    Proto3MessageField,
    Proto3MessageOneOfField,
    Proto3MessageOneOfFieldSubField,
    Proto3RepeatedType,
    Proto3SInt64Type,
    Proto3StringType,
    Proto3UInt64Type,
    type ReadOnlyProto3MapValueType,
    type ReadOnlyProto3Message,
} from '@czfabrics/zod-to-proto'
import * as protobuf from 'protobufjs'
import { describe, test, vi } from 'vitest'

const getTaskMessage = function (name: string) {
    return Proto3Message.new({
        name,
        fields: [],
        extensions: [],
        comments: [],
    })
}

const getAccessMessage = function () {
    return Proto3Message.new({
        name: 'Access',
        fields: [
            Proto3MessageField.new({
                key: 'level',
                index: 1,
                optionalState: 'NONE',
                type: Proto3Int32Type.new(),
                extensions: [],
                comments: [],
            }),
        ],
        extensions: [],
        comments: [],
    })
}

const getTargetMessage = function () {
    return Proto3Message.new({
        name: 'Target',
        fields: [
            Proto3MessageField.new({
                key: 'external_id',
                index: 1,
                optionalState: 'NONE',
                type: Proto3StringType.new(),
                extensions: [],
                comments: [],
            }),
        ],
        extensions: [],
        comments: [],
    })
}

const getUserRoleEnum = function () {
    return Proto3Enum.new({
        name: 'UserRole',
        fields: [
            Proto3EnumField.new({
                key: 'ADMIN',
                index: 0,
                extensions: [],
                comments: [],
            }),
            Proto3EnumField.new({
                key: 'VIEWER',
                index: 1,
                extensions: [],
                comments: [],
            }),
        ],
        extensions: [],
        comments: [],
    })
}

const getOneOfTaskMessage = function () {
    return Proto3Message.new({
        name: 'Task',
        fields: [
            Proto3MessageOneOfField.new({
                key: 'task',
                subFields: [
                    Proto3MessageOneOfFieldSubField.new({
                        key: 'synchronize_users',
                        index: 1,
                        optionalState: 'NOT_NEEDED',
                        type: getTargetMessage(),
                        extensions: [],
                        comments: [],
                    }),
                    Proto3MessageOneOfFieldSubField.new({
                        key: 'create_workspace',
                        index: 2,
                        optionalState: 'NOT_NEEDED',
                        type: getTargetMessage(),
                        extensions: [],
                        comments: [],
                    }),
                ],
                extensions: [],
                comments: [],
            }),
        ],
        extensions: [],
        comments: [],
    })
}

const getInputMessage = function () {
    return Proto3Message.new({
        name: 'Input',
        fields: [
            Proto3MessageField.new({
                key: 'user_id',
                index: 1,
                optionalState: 'NONE',
                type: Proto3Int64Type.new('number'),
                extensions: [],
                comments: [],
            }),
            Proto3MessageField.new({
                key: 'full_name',
                index: 2,
                optionalState: 'PRESENT',
                type: Proto3StringType.new(),
                extensions: [],
                comments: [],
            }),
            Proto3MessageField.new({
                key: 'role',
                index: 3,
                optionalState: 'NONE',
                type: getUserRoleEnum(),
                extensions: [],
                comments: [],
            }),
            Proto3MessageField.new({
                key: 'tasks',
                index: 4,
                optionalState: 'NONE',
                type: Proto3RepeatedType.new({
                    inner: getOneOfTaskMessage(),
                    jsType: 'array',
                }),
                extensions: [],
                comments: [],
            }),
            Proto3MessageField.new({
                key: 'accesses',
                index: 5,
                optionalState: 'NONE',
                type: Proto3MapType.new({
                    key: Proto3StringType.new(),
                    value: getAccessMessage(),
                }),
                extensions: [],
                comments: [],
            }),
        ],
        extensions: [],
        comments: [],
    })
}

const getCodecMessages = function (): readonly ReadOnlyProto3Message[] {
    return [
        getAccessMessage(),
        getTargetMessage(),
        getOneOfTaskMessage(),
        getInputMessage(),
    ]
}

const getRoot = function () {
    const resolver = new Proto3RuntimeMessageResolver(
        new Proto3RuntimeDefaultAbsentValueStrategy()
    )

    const root = new protobuf.Root()
    const namespace = root.define('demo.v1')

    namespace.add(new Proto3RuntimeEnumResolver().resolveType(getUserRoleEnum()))

    for (const message of getCodecMessages()) {
        namespace.add(resolver.resolveType(message))
    }

    root.resolveAll()

    return root
}

//// rebuilt from the resolved descriptor, so it carries the same schema without the overrides
const getNativeRoot = function () {
    const root = protobuf.Root.fromJSON(getRoot().toJSON())

    root.resolveAll()

    return root
}

describe('`Proto3RuntimeMessageResolver` test suite', () => {
    test('Testing a plain message', async ({ expect }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const message = Proto3Message.new({
            name: 'User',
            fields: [
                Proto3MessageField.new({
                    key: 'id',
                    index: 1,
                    optionalState: 'NONE',
                    type: Proto3Int64Type.new('number'),
                    extensions: [],
                    comments: [],
                }),
                Proto3MessageField.new({
                    key: 'full_name',
                    index: 2,
                    optionalState: 'PRESENT',
                    type: Proto3StringType.new(),
                    extensions: [],
                    comments: [],
                }),
            ],
            extensions: [],
            comments: [],
        })

        const result = resolver.resolveType(message)

        expect(result).toBeInstanceOf(protobuf.Type)
        expect(result.name).toBe('User')
        expect(result.toJSON()).toStrictEqual({
            fields: {
                id: { id: 1, type: 'int64' },
                full_name: {
                    id: 2,
                    type: 'string',
                    options: { proto3_optional: true },
                },
            },
        })
    })

    test('Testing a message holding a one of field', async ({ expect }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const message = Proto3Message.new({
            name: 'PostAsyncTasksInputTask',
            fields: [
                Proto3MessageOneOfField.new({
                    key: 'task',
                    subFields: [
                        Proto3MessageOneOfFieldSubField.new({
                            key: 'synchronize_users',
                            index: 1,
                            optionalState: 'NOT_NEEDED',
                            type: getTaskMessage('SynchronizeUsersTask'),
                            extensions: [],
                            comments: [],
                        }),
                        Proto3MessageOneOfFieldSubField.new({
                            key: 'create_workspace',
                            index: 2,
                            optionalState: 'NOT_NEEDED',
                            type: getTaskMessage('CreateWorkspaceTask'),
                            extensions: [],
                            comments: [],
                        }),
                        Proto3MessageOneOfFieldSubField.new({
                            key: 'update_workspace',
                            index: 3,
                            optionalState: 'NOT_NEEDED',
                            type: getTaskMessage('UpdateWorkspaceTask'),
                            extensions: [],
                            comments: [],
                        }),
                    ],
                    extensions: [],
                    comments: [],
                }),
            ],
            extensions: [],
            comments: [],
        })

        const result = resolver.resolveType(message)

        expect(result.toJSON()).toStrictEqual({
            fields: {
                synchronize_users: { id: 1, type: 'SynchronizeUsersTask' },
                create_workspace: { id: 2, type: 'CreateWorkspaceTask' },
                update_workspace: { id: 3, type: 'UpdateWorkspaceTask' },
            },
            oneofs: {
                task: {
                    oneof: ['synchronize_users', 'create_workspace', 'update_workspace'],
                },
            },
        })
    })

    test('Testing that a one of binds its sub fields to the type', async ({ expect }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const result = resolver.resolveType(getOneOfTaskMessage())

        expect(result).toBeInstanceOf(protobuf.Type)
        expect(result.oneofsArray.map((oneof) => oneof.name)).toStrictEqual(['task'])
        expect(
            result.oneofsArray[0]?.fieldsArray.map((field) => field.name)
        ).toStrictEqual(['synchronize_users', 'create_workspace'])
    })

    test('Testing that a repeated scalar keeps the proto3 packed encoding and reads the expanded one', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const message = Proto3Message.new({
            name: 'Scores',
            fields: [
                Proto3MessageField.new({
                    key: 'values',
                    index: 1,
                    optionalState: 'NONE',
                    type: Proto3RepeatedType.new({
                        inner: Proto3Int32Type.new(),
                        jsType: 'array',
                    }),
                    extensions: [],
                    comments: [],
                }),
            ],
            extensions: [],
            comments: [],
        })

        const root = new protobuf.Root()
        const resolved = resolver.resolveType(message)

        root.define('demo.v1').add(resolved)
        root.resolveAll()

        const Scores = root.lookupType('demo.v1.Scores')
        const bytes = Buffer.from(Scores.encode({ values: [1, 2, 3] }).finish())

        //// proto2 would resolve the same field as expanded, emitting `080108020803`
        expect(bytes.toString('hex')).toBe('0a03010203')
        expect(Scores.decode(Buffer.from('080108020803', 'hex'))).toStrictEqual({
            values: [1, 2, 3],
        })
    })

    test('Testing that an empty packed repeated scalar decodes as absent', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy({
                ...PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES,
                repeated: 'absent',
            })
        )

        const message = Proto3Message.new({
            name: 'Scores',
            fields: [
                Proto3MessageField.new({
                    key: 'values',
                    index: 1,
                    optionalState: 'NONE',
                    type: Proto3RepeatedType.new({
                        inner: Proto3Int32Type.new(),
                        jsType: 'array',
                    }),
                    extensions: [],
                    comments: [],
                }),
            ],
            extensions: [],
            comments: [],
        })

        const root = new protobuf.Root()

        root.define('demo.v1').add(resolver.resolveType(message))
        root.resolveAll()

        const Scores = root.lookupType('demo.v1.Scores')

        expect(Scores.decode(Buffer.from('0a00', 'hex'))).toStrictEqual({
            values: 'absent',
        })
    })

    test('Testing a full round trip in the JS shape', async ({ expect }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const value = {
            userId: 42,
            fullName: 'Ada',
            role: 'VIEWER',
            tasks: [
                {
                    task: {
                        $case: 'synchronizeUsers',
                        value: { externalId: 'w-1' },
                    },
                },
            ],
            accesses: { 'team-a': { level: 3 } },
        }

        const decoded = Input.decode(Input.encode(value).finish())

        expect(decoded).toStrictEqual(value)
    })

    test('Testing that an omitted optional field stays omitted', async ({ expect }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const value = {
            userId: 7,
            role: 'ADMIN',
            tasks: [],
            accesses: {},
        }

        const decoded = Input.decode(Input.encode(value).finish())

        expect(decoded).toStrictEqual(value)
    })

    test('Testing that absent non optional fields fall back to the proto3 defaults', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const decoded = Input.decode(new Uint8Array())

        expect(decoded).toStrictEqual({
            userId: 0,
            role: 'ADMIN',
            tasks: [],
            accesses: {},
        })
    })

    test('Testing that an unknown enum name is rejected instead of encoded as zero', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        expect(() =>
            Input.encode({ userId: 1, role: 'GHOST', tasks: [], accesses: {} })
        ).toThrowError(/GHOST.*ADMIN, VIEWER/)
    })

    test('Testing that a raw enum value is left untouched', async ({ expect }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const bytes = Input.encode({
            userId: 0,
            role: 1,
            tasks: [],
            accesses: {},
        }).finish()

        expect(Input.decode(bytes)).toStrictEqual({
            userId: 0,
            role: 'VIEWER',
            tasks: [],
            accesses: {},
        })
    })

    test('Testing that an enum value absent from the schema is rejected on decode', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        //// field 3, varint 99
        expect(() => Input.decode(Buffer.from('1863', 'hex'))).toThrowError(
            /99.*"role".*0, 1/
        )
    })

    test('Testing that a 64-bit value outside the safe range is rejected for a number field', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const bytes = protobuf.Writer.create()
            .uint32((1 << 3) | 0)
            .int64('9007199254740993')
            .finish()

        expect(() => Input.decode(bytes)).toThrowError(/9007199254740993.*"user_id"/)
    })

    test('Testing that a 64-bit value at the safe range edge decodes as a number', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const value = {
            userId: Number.MIN_SAFE_INTEGER,
            role: 'ADMIN',
            tasks: [],
            accesses: {},
        }

        expect(Input.decode(Input.encode(value).finish())).toStrictEqual(value)
    })

    test('Testing that short and long 64-bit varints decode to the same numbers', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )
        const getField = function (
            key: string,
            index: number,
            inner: Parameters<typeof Proto3RepeatedType.new>[0]['inner']
        ) {
            return Proto3MessageField.new({
                key,
                index,
                optionalState: 'NONE',
                type: Proto3RepeatedType.new({ inner, jsType: 'array' }),
                extensions: [],
                comments: [],
            })
        }

        const message = Proto3Message.new({
            name: 'Counters',
            fields: [
                getField('signed', 1, Proto3Int64Type.new('number')),
                getField('zig_zag', 2, Proto3SInt64Type.new()),
                getField('unsigned', 3, Proto3UInt64Type.new('number')),
            ],
            extensions: [],
            comments: [],
        })

        const root = new protobuf.Root()

        root.define('demo.v1').add(resolver.resolveType(message))
        root.resolveAll()

        const Counters = root.lookupType('demo.v1.Counters')
        const signed = [0, 1, 127, 128, 2 ** 28 - 1, 2 ** 28, -1, Number.MIN_SAFE_INTEGER]
        const unsigned = [0, 1, 127, 128, 2 ** 28 - 1, 2 ** 28, Number.MAX_SAFE_INTEGER]
        const value = { signed, zigZag: signed, unsigned }

        expect(Counters.decode(Counters.encode(value).finish())).toStrictEqual(value)
    })

    test('Testing that the last one of member on the wire wins', async ({ expect }) => {
        const Task = getRoot().lookupType('demo.v1.Task')
        const Target = getRoot().lookupType('demo.v1.Target')

        const target = (externalId: string) => Target.encode({ externalId }).finish()

        const bytes = protobuf.Writer.create()
            .uint32((1 << 3) | 2)
            .bytes(target('a'))
            .uint32((2 << 3) | 2)
            .bytes(target('b'))
            .uint32((1 << 3) | 2)
            .bytes(target('c'))
            .finish()

        expect(Task.decode(bytes)).toStrictEqual({
            task: { $case: 'synchronizeUsers', value: { externalId: 'c' } },
        })
    })

    test('Testing that a repeated field rejects a value that is not a list', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        expect(() =>
            Input.encode({ userId: 1, role: 'ADMIN', tasks: {}, accesses: {} })
        ).toThrowError(/repeated field "tasks"/)
    })

    test('Testing that a null repeated or map field encodes as absent', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const bytes = Input.encode({
            userId: 1,
            role: 'ADMIN',
            tasks: null,
            accesses: null,
        }).finish()

        expect(Input.decode(bytes)).toStrictEqual({
            userId: 1,
            role: 'ADMIN',
            tasks: [],
            accesses: {},
        })
    })

    test('Testing that map keys are never camel cased', async ({ expect }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const value = {
            userId: 1,
            role: 'ADMIN',
            tasks: [],
            accesses: { team_a: { level: 1 } },
        }

        const decoded = Input.decode(Input.encode(value).finish()) as unknown as {
            accesses: Record<string, unknown>
        }

        expect(Object.keys(decoded.accesses)).toStrictEqual(['team_a'])
    })

    test('Testing that a map key named __proto__ decodes as an entry', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const value = {
            userId: 1,
            role: 'ADMIN',
            tasks: [],
            accesses: JSON.parse('{"__proto__": {"level": 7}}'),
        }

        const decoded = Input.decode(Input.encode(value).finish()) as unknown as {
            accesses: Record<string, unknown>
        }

        expect(Object.getPrototypeOf(decoded.accesses)).toBe(Object.prototype)
        expect(Object.keys(decoded.accesses)).toStrictEqual(['__proto__'])
        expect(
            Object.getOwnPropertyDescriptor(decoded.accesses, '__proto__')?.value
        ).toStrictEqual({
            level: 7,
        })
    })

    test('Testing that 64-bit map keys decode back to their decimal value', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const message = Proto3Message.new({
            name: 'Ledger',
            fields: [
                Proto3MessageField.new({
                    key: 'signed_labels',
                    index: 1,
                    optionalState: 'NONE',
                    type: Proto3MapType.new({
                        key: Proto3SInt64Type.new(),
                        value: Proto3StringType.new(),
                    }),
                    extensions: [],
                    comments: [],
                }),
                Proto3MessageField.new({
                    key: 'unsigned_labels',
                    index: 2,
                    optionalState: 'NONE',
                    type: Proto3MapType.new({
                        key: Proto3UInt64Type.new('bigint'),
                        value: Proto3StringType.new(),
                    }),
                    extensions: [],
                    comments: [],
                }),
            ],
            extensions: [],
            comments: [],
        })

        const root = new protobuf.Root()

        root.define('demo.v1').add(resolver.resolveType(message))
        root.resolveAll()

        const Ledger = root.lookupType('demo.v1.Ledger')

        const value = {
            signedLabels: { '5': 'five', '-9007199254740993': 'below safe' },
            unsignedLabels: { '18446744073709551615': 'max' },
        }

        const decoded = Ledger.decode(Ledger.encode(value).finish())

        expect(decoded).toStrictEqual(value)
    })

    test('Testing that a set field maps a Set to and from its list', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const message = Proto3Message.new({
            name: 'Tags',
            fields: [
                Proto3MessageField.new({
                    key: 'names',
                    index: 1,
                    optionalState: 'NONE',
                    type: Proto3RepeatedType.new({
                        inner: Proto3StringType.new(),
                        jsType: 'set',
                    }),
                    extensions: [],
                    comments: [],
                }),
            ],
            extensions: [],
            comments: [],
        })

        const root = new protobuf.Root()

        root.define('demo.v1').add(resolver.resolveType(message))
        root.resolveAll()

        const Tags = root.lookupType('demo.v1.Tags')
        const value = { names: new Set(['a', 'b']) }

        expect(Tags.decode(Tags.encode(value).finish())).toStrictEqual(value)
        expect(() => Tags.encode({ names: ['a'] })).toThrowError(/expected a Set/)
    })

    test('Testing that a bool map key keeps false apart from true', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const message = Proto3Message.new({
            name: 'Flags',
            fields: [
                Proto3MessageField.new({
                    key: 'labels',
                    index: 1,
                    optionalState: 'NONE',
                    type: Proto3MapType.new({
                        key: Proto3BoolType.new(),
                        value: Proto3StringType.new(),
                    }),
                    extensions: [],
                    comments: [],
                }),
            ],
            extensions: [],
            comments: [],
        })

        const root = new protobuf.Root()

        root.define('demo.v1').add(resolver.resolveType(message))
        root.resolveAll()

        const Flags = root.lookupType('demo.v1.Flags')
        const value = { labels: { true: 'on', false: 'off' } }

        expect(Flags.decode(Flags.encode(value).finish())).toStrictEqual(value)
    })

    test('Testing that a map value missing from the wire decodes to its typed default', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const getMapField = (
            key: string,
            index: number,
            value: ReadOnlyProto3MapValueType
        ) =>
            Proto3MessageField.new({
                key,
                index,
                optionalState: 'NONE',
                type: Proto3MapType.new({ key: Proto3StringType.new(), value }),
                extensions: [],
                comments: [],
            })

        const message = Proto3Message.new({
            name: 'Blobs',
            fields: [
                getMapField('payloads', 1, Proto3BytesType.new()),
                getMapField('counters', 2, Proto3Int64Type.new('bigint')),
            ],
            extensions: [],
            comments: [],
        })

        const root = new protobuf.Root()

        root.define('demo.v1').add(resolver.resolveType(message))
        root.resolveAll()

        const Blobs = root.lookupType('demo.v1.Blobs')
        const keyOnlyEntry = (tag: number) => [tag, 3, 0x0a, 1, 0x61]
        const decode = () =>
            Blobs.decode(
                Uint8Array.from([...keyOnlyEntry(0x0a), ...keyOnlyEntry(0x12)])
            ) as unknown as { payloads: { a: unknown }; counters: { a: unknown } }
        const decoded = decode()

        expect(decoded.payloads.a).toBeInstanceOf(Uint8Array)
        expect(decoded.payloads.a).toHaveLength(0)
        expect(decoded.payloads.a).not.toBe(decode().payloads.a)
        expect(decoded.counters.a).toBe(0n)
    })

    test('Testing that a message map value missing from the wire decodes to an empty message', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')
        const keyOnlyEntry = Uint8Array.from([0x2a, 3, 0x0a, 1, 0x61])

        const decoded = Input.decode(keyOnlyEntry) as unknown as {
            accesses: Record<string, unknown>
        }

        expect(decoded.accesses).toStrictEqual({ a: { level: 0 } })
    })

    test('Testing that the wire format stays untouched by the conversion', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const bytes = Input.encode({
            userId: 42,
            fullName: 'Ada',
            role: 'VIEWER',
            tasks: [
                {
                    task: {
                        $case: 'synchronizeUsers',
                        value: { externalId: 'w-1' },
                    },
                },
            ],
            accesses: {},
        }).finish()

        const NativeInput = getNativeRoot().lookupType('demo.v1.Input')
        const native = NativeInput.toObject(NativeInput.decode(bytes), {
            longs: Number,
        })

        expect(native).toStrictEqual({
            user_id: 42,
            full_name: 'Ada',
            role: 1,
            tasks: [{ synchronize_users: { external_id: 'w-1' } }],
        })
    })

    test('Testing that a non optional field at its proto3 default is not written', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const bytes = Input.encode({
            userId: 0,
            role: 'ADMIN',
            tasks: [],
            accesses: {},
        }).finish()

        expect(bytes).toHaveLength(0)
    })

    test('Testing that an optional field at its proto3 default is still written', async ({
        expect,
    }) => {
        const Input = getRoot().lookupType('demo.v1.Input')

        const value = {
            userId: 0,
            fullName: '',
            role: 'ADMIN',
            tasks: [],
            accesses: {},
        }

        const bytes = Input.encode(value).finish()

        expect([...bytes]).toStrictEqual([18, 0])
        expect(Input.decode(bytes)).toStrictEqual(value)
    })

    test('Testing that a nested type converts through its own override', async ({
        expect,
    }) => {
        const Target = getRoot().lookupType('demo.v1.Target')

        const decoded = Target.decode(Target.encode({ externalId: 'w-9' }).finish())

        expect(decoded).toStrictEqual({ externalId: 'w-9' })
    })

    test('Testing that encoding and decoding skip the protobufjs codegen', async ({
        expect,
        onTestFinished,
    }) => {
        const setup = vi.spyOn(protobuf.Type.prototype, 'setup')
        onTestFinished(() => setup.mockRestore())

        const Target = getRoot().lookupType('demo.v1.Target')

        Target.decode(Target.encode({ externalId: 'w-1' }).finish())

        expect(setup).not.toHaveBeenCalled()
    })

    test('Testing that the protobufjs methods still work beside the codec', async ({
        expect,
    }) => {
        const Target = getRoot().lookupType('demo.v1.Target')

        expect(Target.verify({ external_id: 'w-1' })).toBeNull()
        expect(Target.toObject(Target.fromObject({ external_id: 'w-1' }))).toStrictEqual({
            external_id: 'w-1',
        })
        expect(
            Target.decode(Target.encode({ externalId: 'w-2' }).finish())
        ).toStrictEqual({
            externalId: 'w-2',
        })
    })

    test('Testing that a field added after setup reaches the codec through fromObject', async ({
        expect,
    }) => {
        const Target = getRoot().lookupType('demo.v1.Target')

        Target.setup()
        Target.add(new protobuf.Field('label', 99, 'string'))
        Target.fromObject({ external_id: 'w-3' })

        expect(
            Target.decode(Target.encode({ externalId: 'w-3', label: 'x' }).finish())
        ).toStrictEqual({
            externalId: 'w-3',
            label: 'x',
        })
    })
})
