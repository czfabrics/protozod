import { Proto3RuntimeBufferWriter } from '#proto3_runtime/classes/proto3_runtime_buffer_writer'
import protobuf from 'protobufjs'
import { describe, test } from 'vitest'

type WriteSteps = (writer: protobuf.Writer) => protobuf.Writer

const writeBoth = function (steps: WriteSteps) {
    return {
        actual: steps(new Proto3RuntimeBufferWriter()).finish(),
        expected: Buffer.from(steps(protobuf.Writer.create()).finish()),
    }
}

describe('Proto3RuntimeBufferWriter', () => {
    test('Testing that 32 bit values match protobufjs', ({ expect }) => {
        const { actual, expected } = writeBoth((writer) =>
            writer
                .uint32(0)
                .uint32(300)
                .uint32(4294967295)
                .int32(-1)
                .int32(2147483647)
                .sint32(-123456)
                .fixed32(4294967295)
                .sfixed32(-2)
                .bool(true)
                .bool(false)
                .float(1.5)
                .double(-0.1)
        )

        expect(actual).toStrictEqual(expected)
    })

    test('Testing that 64 bit values match protobufjs', ({ expect }) => {
        const { actual, expected } = writeBoth((writer) =>
            writer
                .int64(0)
                .int64(4294967296)
                .int64(-5)
                .int64('9007199254740993')
                .uint64('18446744073709551615')
                .sint64(-9007199254740991)
                .fixed64('123456789012345')
                .sfixed64(-7)
        )

        expect(actual).toStrictEqual(expected)
    })

    test('Testing that strings and bytes match protobufjs', ({ expect }) => {
        const { actual, expected } = writeBoth((writer) =>
            writer
                .string('')
                .string('short é ✓ 😀 \ud800')
                .string('long '.repeat(40))
                .string('😀 long \ud800 '.repeat(2000))
                .bytes(new Uint8Array([1, 2, 3]))
                .bytes('AQID')
                .bytes(new Uint8Array(0))
        )

        expect(actual).toStrictEqual(expected)
    })

    test('Testing that nested forks match protobufjs', ({ expect }) => {
        const { actual, expected } = writeBoth((writer) =>
            writer
                .uint32(10)
                .fork()
                .string('x'.repeat(200))
                .uint32(18)
                .fork()
                .string('y'.repeat(20000))
                .ldelim()
                .uint32(26)
                .fork()
                .ldelim()
                .ldelim()
                .uint32(34)
                .fork()
                .string('discarded')
                .reset()
        )

        expect(actual).toStrictEqual(expected)
    })

    test('Testing that ldelim without a fork prefixes everything like protobufjs', ({
        expect,
    }) => {
        const { actual, expected } = writeBoth((writer) =>
            writer.uint32(8).string('z'.repeat(300)).ldelim()
        )

        expect(actual).toStrictEqual(expected)
    })

    test('Testing that len and encodeDelimited match protobufjs', ({ expect }) => {
        const type = new protobuf.Type('Item').add(
            new protobuf.Field('name', 1, 'string')
        )

        new protobuf.Root().add(type)

        const writer = new Proto3RuntimeBufferWriter().uint32(300)

        expect(writer.len).toBe(2)

        const { actual, expected } = writeBoth((writer) =>
            type.encodeDelimited(
                { name: 'a' },
                type.encodeDelimited({ name: 'b' }, writer)
            )
        )

        expect(actual).toStrictEqual(expected)
    })

    test('Testing that a message larger than the buffer matches protobufjs', ({
        expect,
    }) => {
        const { actual, expected } = writeBoth((writer) => {
            for (let index = 0; index < 20000; index++) {
                writer.uint32(10).fork().string(`item ${index}`).ldelim()
            }

            return writer
        })

        expect(actual).toStrictEqual(expected)
    })

    test('Testing that a finished writer starts empty and shares no buffer', ({
        expect,
    }) => {
        const first = new Proto3RuntimeBufferWriter()

        first.uint32(1).finish()

        const second = new Proto3RuntimeBufferWriter().uint32(200)

        expect(first.uint32(7).finish()).toStrictEqual(Buffer.from([7]))
        expect(second.finish()).toStrictEqual(Buffer.from([200, 1]))
    })

    test('Testing that a writer finished twice keeps the retained buffer', ({
        expect,
    }) => {
        const writer = new Proto3RuntimeBufferWriter()

        writer.uint32(1).finish()
        writer.finish()

        const next = new Proto3RuntimeBufferWriter() as unknown as { buffer: Buffer }

        expect(next.buffer.length).toBeGreaterThanOrEqual(64 * 1024)
    })

    test('Testing that finishing with an open fork throws and frees the writer', ({
        expect,
    }) => {
        const writer = new Proto3RuntimeBufferWriter()

        writer.uint32(1).fork().string('a')

        expect(() => writer.finish()).toThrowError(
            'Cannot finish a writer with 1 open fork(s)'
        )
        expect(writer.uint32(7).finish()).toStrictEqual(Buffer.from([7]))
    })

    test('Testing that a value other than a string is rejected by string', ({
        expect,
    }) => {
        const writer = new Proto3RuntimeBufferWriter()

        expect(() => writer.string(5 as unknown as string)).toThrowError(
            new TypeError('Cannot write a number as a string')
        )
    })

    test('Testing that create returns a Proto3RuntimeBufferWriter', ({ expect }) => {
        expect(Proto3RuntimeBufferWriter.create()).toBeInstanceOf(
            Proto3RuntimeBufferWriter
        )
    })
})
