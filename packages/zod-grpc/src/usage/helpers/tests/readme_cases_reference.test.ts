import { README_CASES } from '#usage/helpers/tests/readme_cases'
import {
    decodeDescriptorSet,
    getReferenceOutput,
    importTsProtoModule,
} from '#usage/helpers/tests/readme_cases_reference'
import type {
    DescriptorFile,
    TsProtoMessageFns,
    TsProtoModule,
    TsProtoServiceDefinition,
} from '#usage/helpers/tests/readme_cases_reference'
import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import type { ZodRuntimeDefinition } from '#usage/types/runtime'
import { camelCase } from 'change-case'
import { beforeAll, describe, test } from 'vitest'

type CodecPair = {
    label: string
    value: unknown
    encode(value: unknown): Buffer
    decode(bytes: Buffer): unknown
    tsProto: TsProtoMessageFns
}

const isDefault = function (value: unknown): boolean {
    return (
        value === false ||
        (Array.isArray(value) && value.length === 0) ||
        (typeof value === 'object' && value !== null && Object.keys(value).length === 0)
    )
}

const normalize = function (value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(normalize)
    }

    if (typeof value !== 'object' || value === null) {
        return value
    }

    const entries = Object.entries(value)
        .map(([key, item]) => [key, normalize(item)] as const)
        .filter(([, item]) => !isDefault(item))

    return Object.fromEntries(entries)
}

const toTsProtoValue = function (value: unknown): unknown {
    if (value instanceof Set || Array.isArray(value)) {
        return [...value].map(toTsProtoValue)
    }

    if (typeof value !== 'object' || value === null) {
        return value
    }

    if (Object.getPrototypeOf(value) !== Object.prototype) {
        return value
    }

    return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, toTsProtoValue(item)])
    )
}

const getMessageFns = function (module: TsProtoModule, typeName: string) {
    return module[typeName.split('.').at(-1)!] as TsProtoMessageFns
}

const getMethodFns = function (
    module: TsProtoModule,
    serviceName: string,
    methodName: string
) {
    const definition = module[
        `${serviceName.split('.').at(-1)}Definition`
    ] as TsProtoServiceDefinition

    return definition.methods[camelCase(methodName)]!
}

describe.for(README_CASES)(
    'README case `$name`: against protoc and ts-proto',
    (readmeCase) => {
        let runtime: ZodRuntimeDefinition
        let ourFiles: DescriptorFile[]
        let protocFiles: DescriptorFile[]
        let tsProto: TsProtoModule

        beforeAll(async () => {
            runtime = zodToRuntime(readmeCase.raw)
            ourFiles = decodeDescriptorSet(runtime.protoset)

            const reference = getReferenceOutput(
                'reference',
                readmeCase,
                ourFiles.at(-1)!.name
            )

            protocFiles = decodeDescriptorSet(reference.protocDescriptorSet)
            tsProto = await importTsProtoModule(reference)
        })

        test("Testing that the generated file matches protoc's", ({ expect }) => {
            expect(normalize(ourFiles.at(-1))).toStrictEqual(
                normalize(protocFiles.at(-1))
            )
        })

        test('Testing that the protoset ships the same files as protoc', ({ expect }) => {
            const getSortedNames = (files: DescriptorFile[]) =>
                files.map((file) => file.name).toSorted()

            expect(getSortedNames(ourFiles)).toStrictEqual(getSortedNames(protocFiles))
        })

        const getCodecPairs = function (): CodecPair[] {
            const messagePairs = readmeCase.messages.map((sample) => {
                const type = runtime.root.lookupType(sample.typeName)

                return {
                    label: sample.typeName,
                    value: sample.value,
                    encode: (value: unknown) =>
                        Buffer.from(type.encode(value as object).finish()),
                    decode: (bytes: Buffer) => type.decode(bytes),
                    tsProto: getMessageFns(tsProto, sample.typeName),
                }
            })

            const callPairs = readmeCase.calls.flatMap((call) => {
                const method = runtime.services[call.serviceName]![call.methodName]!
                const methodFns = getMethodFns(tsProto, call.serviceName, call.methodName)
                const label = `${call.serviceName}/${call.methodName}`

                return [
                    {
                        label: `${label} request`,
                        value: call.request,
                        encode: method.requestSerialize,
                        decode: method.requestDeserialize,
                        tsProto: methodFns.requestType,
                    },
                    ...call.responses.map((response) => ({
                        label: `${label} response`,
                        value: response,
                        encode: method.responseSerialize,
                        decode: method.responseDeserialize,
                        tsProto: methodFns.responseType,
                    })),
                ]
            })

            return [...messagePairs, ...callPairs]
        }

        const encodeWithTsProto = function (pair: CodecPair) {
            return Buffer.from(
                pair.tsProto
                    .encode(pair.tsProto.fromPartial(toTsProtoValue(pair.value)))
                    .finish()
            )
        }

        test('Testing that ts-proto reads every value the runtime writes', ({
            expect,
        }) => {
            for (const pair of getCodecPairs()) {
                expect(pair.tsProto.decode(pair.encode(pair.value)), pair.label).toEqual(
                    toTsProtoValue(pair.value)
                )
            }
        })

        test('Testing that the runtime reads every value ts-proto writes', ({
            expect,
        }) => {
            for (const pair of getCodecPairs()) {
                const decoded = pair.decode(encodeWithTsProto(pair)) as object

                expect({ ...decoded }, pair.label).toStrictEqual(pair.value)
            }
        })

        test('Testing that the runtime writes the same bytes as ts-proto', ({
            expect,
        }) => {
            for (const pair of getCodecPairs()) {
                expect(pair.encode(pair.value), pair.label).toStrictEqual(
                    encodeWithTsProto(pair)
                )
            }
        })
    }
)
