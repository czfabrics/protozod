import { Proto3Empty } from '#plugin/types/google_protobuf'
import { Proto3MapType, Proto3RepeatedType } from '#proto3_definition/types/dynamic_size'
import {
    Proto3MessageField,
    Proto3MessageOneOfFieldSubField,
} from '#proto3_definition/types/fields'
import { Proto3Enum, Proto3Message } from '#proto3_definition/types/messages'
import {
    Proto3Int64Type,
    Proto3StringType,
} from '#proto3_definition/types/scalar_standalones'
import { Proto3RuntimeDefaultAbsentValueStrategy } from '#proto3_runtime/classes/proto3_runtime_default_absent_value_strategy'
import { Proto3RuntimeFieldResolver } from '#proto3_runtime/classes/proto3_runtime_field_resolver'
import { Proto3RuntimeMessageResolver } from '#proto3_runtime/classes/proto3_runtime_message_resolver'
import { isBigIntField } from '#proto3_runtime/helpers/is_bigint_field'
import { isSetField } from '#proto3_runtime/helpers/is_set_field'
import type { ReadOnlyProto3MessageFieldType } from '#proto3_definition/types/fields'
import type { Proto3OptionalState } from '#proto3_definition/types/fields'
import * as protobuf from 'protobufjs'
import { describe, test } from 'vitest'

const getField = function (
    type: ReadOnlyProto3MessageFieldType,
    index: number = 1,
    optionalState: Proto3OptionalState = 'NONE'
) {
    return Proto3MessageField.new({
        key: 'some_field',
        index,
        optionalState,
        type,
        extensions: [],
        comments: [],
    })
}

const getValueType = function (type: ReadOnlyProto3MessageFieldType) {
    const message = Proto3Message.new({
        name: 'Holder',
        fields: [
            Proto3MessageField.new({
                key: 'value',
                index: 1,
                optionalState: 'NONE',
                type,
                extensions: [],
                comments: [],
            }),
        ],
        extensions: [],
        comments: [],
    })

    const root = new protobuf.Root()

    root.define('demo.v1').add(
        new Proto3RuntimeMessageResolver(
            new Proto3RuntimeDefaultAbsentValueStrategy()
        ).resolveType(message)
    )
    root.resolveAll()

    return root.lookupType('demo.v1.Holder')
}

const getUserMessage = function () {
    return Proto3Message.new({
        name: 'User',
        fields: [],
        extensions: [],
        comments: [],
    })
}

describe('`Proto3RuntimeFieldResolver` test suite', () => {
    test('Testing a scalar field', async ({ expect }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const result = resolver.resolveType(getField(Proto3StringType.new()))

        expect(result).toBeInstanceOf(protobuf.Field)
        expect(result.name).toBe('some_field')
        expect(result.toJSON()).toStrictEqual({ id: 1, type: 'string' })
    })

    test('Testing an optional scalar field', async ({ expect }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const result = resolver.resolveType(
            getField(Proto3StringType.new(), 2, 'PRESENT')
        )

        expect(result.toJSON()).toStrictEqual({
            id: 2,
            type: 'string',
            options: { proto3_optional: true },
        })
    })

    test('Testing a message reference field', async ({ expect }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const result = resolver.resolveType(getField(getUserMessage()))

        expect(result.toJSON()).toStrictEqual({ id: 1, type: 'User' })
    })

    test('Testing an enum reference field', async ({ expect }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const userRole = Proto3Enum.new({
            name: 'UserRole',
            fields: [],
            extensions: [],
            comments: [],
        })

        const result = resolver.resolveType(getField(userRole))

        expect(result.toJSON()).toStrictEqual({ id: 1, type: 'UserRole.Value' })
    })

    test('Testing an imported type field', async ({ expect }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const result = resolver.resolveType(getField(Proto3Empty.useType()))

        expect(result.toJSON()).toStrictEqual({ id: 1, type: '.google.protobuf.Empty' })
    })

    test('Testing a repeated field', async ({ expect }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const repeated = Proto3RepeatedType.new({
            inner: Proto3StringType.new(),
            jsType: 'array',
        })

        const result = resolver.resolveType(getField(repeated))

        expect(result.repeated).toBe(true)
        expect(result.toJSON()).toStrictEqual({ id: 1, rule: 'repeated', type: 'string' })
    })

    test('Testing that a set field maps a Set to and from its list', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const result = resolver.resolveType(
            getField(
                Proto3RepeatedType.new({ inner: Proto3StringType.new(), jsType: 'set' })
            )
        ) as protobuf.Field

        expect(resolver.resolveProtoField(result, new Set(['a', 'b']))).toStrictEqual([
            'a',
            'b',
        ])
        expect(resolver.resolveJsField(result, ['a', 'b'])).toStrictEqual(
            new Set(['a', 'b'])
        )
        expect(() => resolver.resolveProtoField(result, ['a'])).toThrowError(
            /expected a Set/
        )
    })

    test('Testing that a set of 64-bit integers is both a set and a bigint field', async ({
        expect,
    }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const result = resolver.resolveType(
            getField(
                Proto3RepeatedType.new({
                    inner: Proto3Int64Type.new('bigint'),
                    jsType: 'set',
                })
            )
        )

        expect(isSetField(result)).toBe(true)
        expect(isBigIntField(result)).toBe(true)
    })

    test('Testing a map field', async ({ expect }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const accessMessage = Proto3Message.new({
            name: 'Access',
            fields: [],
            extensions: [],
            comments: [],
        })

        const map = Proto3MapType.new({
            key: Proto3StringType.new(),
            value: accessMessage,
        })

        const result = resolver.resolveType(getField(map))

        expect(result).toBeInstanceOf(protobuf.MapField)
        expect(result.toJSON()).toStrictEqual({
            id: 1,
            keyType: 'string',
            type: 'Access',
        })
    })

    test('Testing a one of sub field', async ({ expect }) => {
        const resolver = new Proto3RuntimeFieldResolver()

        const subField = Proto3MessageOneOfFieldSubField.new({
            key: 'synchronize_users',
            index: 3,
            optionalState: 'NOT_NEEDED',
            type: getUserMessage(),
            extensions: [],
            comments: [],
        })

        const result = resolver.resolveType(subField)

        expect(result.name).toBe('synchronize_users')
        expect(result.toJSON()).toStrictEqual({ id: 3, type: 'User' })
    })

    test('Testing that a bigint int64 field round trips past 2^53', async ({
        expect,
    }) => {
        const Holder = getValueType(Proto3Int64Type.new('bigint'))

        const value = { value: 2n ** 60n + 7n }

        const decoded = Holder.decode(Holder.encode(value).finish()) as unknown as {
            value: unknown
        }

        expect(typeof decoded.value).toBe('bigint')
        expect(decoded).toStrictEqual(value)
    })

    test('Testing that a number int64 field still decodes to a number', async ({
        expect,
    }) => {
        const Holder = getValueType(Proto3Int64Type.new('number'))

        const value = { value: 3 }

        const decoded = Holder.decode(Holder.encode(value).finish())

        expect(decoded).toStrictEqual(value)
    })
})
