import { Proto3RepeatedType } from '#proto3_definition/types/dynamic_size'
import { Proto3MessageField } from '#proto3_definition/types/fields'
import { Proto3Message } from '#proto3_definition/types/messages'
import {
    Proto3BytesType,
    Proto3StringType,
} from '#proto3_definition/types/scalar_standalones'
import {
    PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES,
    Proto3RuntimeDefaultAbsentValueStrategy,
} from '#proto3_runtime/classes/proto3_runtime_default_absent_value_strategy'
import { Proto3RuntimeMessageResolver } from '#proto3_runtime/classes/proto3_runtime_message_resolver'
import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import * as protobuf from 'protobufjs'
import { describe, test } from 'vitest'

const getHolderType = function (absentValueStrategy: Proto3RuntimeAbsentValueStrategy) {
    const message = Proto3Message.new({
        name: 'Holder',
        fields: [
            Proto3MessageField.new({
                key: 'nickname',
                index: 1,
                optionalState: 'PRESENT',
                type: Proto3StringType.new(),
                extensions: [],
                comments: [],
            }),
            Proto3MessageField.new({
                key: 'tags',
                index: 2,
                optionalState: 'NONE',
                type: Proto3RepeatedType.new({
                    inner: Proto3StringType.new(),
                    jsType: 'array',
                }),
                extensions: [],
                comments: [],
            }),
            Proto3MessageField.new({
                key: 'payload',
                index: 3,
                optionalState: 'NONE',
                type: Proto3BytesType.new(),
                extensions: [],
                comments: [],
            }),
            Proto3MessageField.new({
                key: 'labels',
                index: 4,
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

    root.define('demo.v1').add(
        new Proto3RuntimeMessageResolver(absentValueStrategy).resolveType(message)
    )
    root.resolveAll()

    return root.lookupType('demo.v1.Holder')
}

describe('`Proto3RuntimeDefaultAbsentValueStrategy` test suite', () => {
    test('Testing that the default values apply to absent fields', async ({ expect }) => {
        const Holder = getHolderType(new Proto3RuntimeDefaultAbsentValueStrategy())

        expect(Holder.decode(new Uint8Array())).toStrictEqual({
            tags: [],
            payload: new Uint8Array(),
            labels: new Set(),
        })
    })

    test('Testing that each decode gets its own copy of a default value', async ({
        expect,
    }) => {
        const Holder = getHolderType(new Proto3RuntimeDefaultAbsentValueStrategy())

        const first = Holder.decode(new Uint8Array()) as unknown as { tags: string[] }
        const second = Holder.decode(new Uint8Array()) as unknown as { tags: string[] }

        first.tags.push('mutated')

        expect(second.tags).toStrictEqual([])
        expect(PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES.repeated).toStrictEqual([])
    })

    test('Testing that custom values replace the defaults', async ({ expect }) => {
        const Holder = getHolderType(
            new Proto3RuntimeDefaultAbsentValueStrategy({
                ...PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES,
                optional: null,
                bytes: Buffer.alloc(0),
            })
        )

        const decoded = Holder.decode(new Uint8Array()) as unknown as {
            nickname: unknown
            payload: unknown
        }

        expect(decoded.nickname).toBeNull()
        expect(Buffer.isBuffer(decoded.payload)).toBe(true)
    })

    test('Testing that a custom strategy decides every absent value', async ({
        expect,
    }) => {
        const Holder = getHolderType({
            getAbsentValue: (field) => `absent ${field.name}`,
        })

        expect(Holder.decode(new Uint8Array())).toStrictEqual({
            nickname: 'absent nickname',
            tags: 'absent tags',
            payload: 'absent payload',
            labels: 'absent labels',
        })
    })
})
