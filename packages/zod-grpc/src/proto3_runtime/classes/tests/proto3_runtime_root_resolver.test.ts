import { Proto3RuntimeDefaultAbsentValueStrategy } from '#proto3_runtime/classes/proto3_runtime_default_absent_value_strategy'
import { Proto3RuntimeRootResolver } from '#proto3_runtime/classes/proto3_runtime_root_resolver'
import {
    Proto3Empty,
    Proto3File,
    Proto3ImportedType,
    Proto3Message,
    Proto3MessageField,
    Proto3RpcFunction,
    Proto3RpcService,
    Proto3StringType,
    Proto3ValidateFieldAnnotation,
    type ReadOnlyAnyProto3Message,
    type ReadOnlyProto3RpcFunction,
} from '@czfabrics/zod-to-proto'
import * as protobuf from 'protobufjs'
import { describe, test } from 'vitest'

const getUserMessage = function () {
    return Proto3Message.new({
        name: 'User',
        fields: [
            Proto3MessageField.new({
                key: 'full_name',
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

const getFile = function (
    functions: readonly ReadOnlyProto3RpcFunction[],
    unscopedMessages: readonly ReadOnlyAnyProto3Message[] = [],
    packageName = 'services.authentication.v1'
) {
    return Proto3File.new({
        syntax: 'proto3',
        packageName,
        typePrefix: null,
        services: [
            Proto3RpcService.new({
                name: 'UserService',
                typePrefix: null,
                functions,
                extensions: [],
                comments: [],
            }),
        ],
        unscopedMessages,
        extensions: [],
    })
}

const getFunction = function (
    name: string,
    input: ReadOnlyAnyProto3Message
): ReadOnlyProto3RpcFunction {
    return Proto3RpcFunction.new({
        name,
        typePrefix: null,
        in: input,
        inStream: false,
        out: Proto3Empty.useType(),
        outStream: false,
        extensions: [],
        comments: [],
    })
}

describe('`Proto3RuntimeRootResolver` test suite', () => {
    test('Testing the package name nesting', async ({ expect }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const root = resolver.resolveType(getFile([], [getUserMessage()]))

        expect(root).toBeInstanceOf(protobuf.Root)
        expect(root.toJSON()).toStrictEqual({
            nested: {
                services: {
                    nested: {
                        authentication: {
                            nested: {
                                v1: {
                                    nested: {
                                        User: {
                                            fields: {
                                                full_name: { id: 1, type: 'string' },
                                            },
                                        },
                                        UserService: { methods: {} },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        })
    })

    test('Testing that a message referenced twice is emitted once', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const user = getUserMessage()
        const root = resolver.resolveType(
            getFile([getFunction('GetUsers', user), getFunction('PostUsers', user)])
        )

        const namespace = root.lookup('services.authentication.v1')

        expect(namespace).toBeInstanceOf(protobuf.Namespace)
        expect(
            (namespace as protobuf.Namespace).nestedArray.map((nested) => nested.name)
        ).toStrictEqual(['User', 'UserService'])
    })

    test('Testing that `getDeepMessages` returns a reused message once', async ({
        expect,
    }) => {
        const user = getUserMessage()
        const file = getFile([
            getFunction('GetUsers', user),
            getFunction('PostUsers', user),
        ])

        const names = file.getDeepMessages().map((message) => message.name)

        expect(names).toStrictEqual(['User'])
    })

    test('Testing that an extension import is not loaded at runtime', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const validatedUser = Proto3Message.new({
            name: 'User',
            fields: [
                Proto3MessageField.new({
                    key: 'full_name',
                    index: 1,
                    optionalState: 'NONE',
                    type: Proto3StringType.new(),
                    extensions: [
                        Proto3ValidateFieldAnnotation.useExtension({ required: true }),
                    ],
                    comments: [],
                }),
            ],
            extensions: [],
            comments: [],
        })

        const root = resolver.resolveType(
            getFile([getFunction('GetUsers', validatedUser)])
        )

        expect(root.lookup('.buf.validate.field')).toBeNull()
        expect(root.lookup('.google.protobuf.Empty')).not.toBeNull()
    })

    test('Testing that a repeated import path is registered once', async ({ expect }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const user = getUserMessage()
        const root = resolver.resolveType(
            getFile([getFunction('GetUsers', user), getFunction('PostUsers', user)])
        )

        expect(root.lookup('.google.protobuf.Empty')).not.toBeNull()
    })

    test('Testing that several files share one root and their imports', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const root = resolver.resolveType([
            getFile([getFunction('GetUsers', getUserMessage())]),
            getFile(
                [getFunction('PostUsers', getUserMessage())],
                [],
                'services.billing.v1'
            ),
        ])

        expect(root.lookupService('services.authentication.v1.UserService')).toBeDefined()
        expect(root.lookupService('services.billing.v1.UserService')).toBeDefined()
        expect(root.lookup('.google.protobuf.Empty')).not.toBeNull()
    })

    test('Testing that the resolved root carries the installed codecs', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const root = resolver.resolveType(getFile([], [getUserMessage()]))
        const User = root.lookupType('services.authentication.v1.User')

        const decoded = User.decode(User.encode({ fullName: 'Ada' }).finish())

        expect(decoded).toStrictEqual({ fullName: 'Ada' })
    })

    test('Testing that an unbundled imported type throws a named error', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        const custom = Proto3ImportedType.new({
            importPath: 'acme/custom.proto',
            typeReference: 'acme.Custom',
        })

        const file = getFile([
            Proto3RpcFunction.new({
                name: 'GetUsers',
                typePrefix: null,
                in: getUserMessage(),
                inStream: false,
                out: custom,
                outStream: false,
                extensions: [],
                comments: [],
            }),
        ])

        expect(() => resolver.resolveType(file)).toThrowError(/acme\/custom\.proto/)
    })

    test('Testing that a package nested in a service of another package is rejected', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        expect(() =>
            resolver.resolveType([
                getFile([], [], 'shop'),
                getFile([], [], 'shop.UserService.v1'),
            ])
        ).toThrowError(
            'Package "shop.UserService.v1" clashes with the service "shop.UserService" of package "shop"'
        )
    })

    test('Testing that a package named after a message of another package is rejected', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeRootResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        )

        expect(() =>
            resolver.resolveType([
                getFile([], [], 'shop.User'),
                getFile([], [getUserMessage()], 'shop'),
            ])
        ).toThrowError(
            'Package "shop.User" clashes with the message "shop.User" of package "shop"'
        )
    })
})
