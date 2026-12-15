import { Proto3ValidateFieldAnnotation } from '#plugin/types/buf_validate'
import { Proto3Deprecated } from '#plugin/types/global'
import { Proto3Extension } from '#proto3_definition/types/extension'
import { getProtosetOptions } from '#proto3_protoset/helpers/get_protoset_options'
import { describe, test } from 'vitest'

describe('`getProtosetOptions` test suite', () => {
    test('Testing that extensions sharing an option name are merged', async ({
        expect,
    }) => {
        const options = getProtosetOptions([
            Proto3ValidateFieldAnnotation.useExtension({ required: true }),
            Proto3Extension.new({
                key: Proto3ValidateFieldAnnotation.useType(),
                value: { string: { prefix: 'a' } },
            }),
        ])

        expect(options).toStrictEqual({
            '.buf.validate.field': { required: true, string: { prefix: 'a' } },
        })
    })

    test('Testing that a bigint becomes its decimal string', async ({ expect }) => {
        const options = getProtosetOptions([
            Proto3Extension.new({
                key: Proto3ValidateFieldAnnotation.useType(),
                value: { int64: { gt: 10n, in: [1n, 2n] } },
            }),
        ])

        expect(options).toStrictEqual({
            '.buf.validate.field': { int64: { gt: '10', in: ['1', '2'] } },
        })
    })

    test('Testing that a non-object value is assigned as-is', async ({ expect }) => {
        const options = getProtosetOptions([Proto3Deprecated.useExtension(true)])

        expect(options).toStrictEqual({ deprecated: true })
    })
})
