import { README_CASES } from '#usage/helpers/tests/readme_cases'
import { compileWithProtoc } from '#usage/helpers/tests/readme_cases_reference'
import { zodToProto } from '#usage/helpers/zod_to_proto'
import { describe, test } from 'vitest'

describe.for(README_CASES)('README case `$name`: generated .proto', (readmeCase) => {
    test('Testing that the generated .proto is the expected one', ({ expect }) => {
        expect(zodToProto(readmeCase.raw)).toMatchSnapshot()
    })

    test('Testing that protoc compiles the generated .proto', ({ expect }) => {
        expect(() => compileWithProtoc(zodToProto(readmeCase.raw))).not.toThrow()
    })
})
