import { README_CASES } from '#usage/helpers/tests/readme_cases'
import type { ReadmeMessageSample } from '#usage/helpers/tests/readme_cases'
import { decodeDescriptorSet } from '#usage/helpers/tests/readme_cases_reference'
import type { DescriptorFile } from '#usage/helpers/tests/readme_cases_reference'
import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import { describe, test } from 'vitest'
import { safeEncode, safeParse } from 'zod'
import type { ZodType } from 'zod'

type DescriptorMessage = {
    name: string
    field?: { name: string; type_name?: string }[]
    nested_type?: DescriptorMessage[]
    enum_type?: { name: string }[]
}

type DescriptorService = {
    name: string
    method?: {
        name: string
        input_type: string
        output_type: string
        client_streaming?: boolean
        server_streaming?: boolean
    }[]
}

const isAcceptedBySchema = function (sample: ReadmeMessageSample, value: unknown) {
    const schema = sample.schema as ZodType

    return sample.direction === 'IN'
        ? safeParse(schema, value).success
        : safeEncode(schema, value).success
}

const collectMessageTypeNames = function (
    scope: string,
    messages: readonly DescriptorMessage[]
): string[] {
    return messages.flatMap((message) => {
        const fullName = `${scope}.${message.name}`

        return [
            fullName,
            ...(message.enum_type ?? []).map(
                (enumType) => `${fullName}.${enumType.name}`
            ),
            ...collectMessageTypeNames(fullName, message.nested_type ?? []),
        ]
    })
}

const collectDeclaredTypeNames = function (files: readonly DescriptorFile[]) {
    return new Set(
        files.flatMap((file) => {
            const scope = file['package'] ? `.${file['package']}` : ''

            return collectMessageTypeNames(
                scope,
                (file['message_type'] ?? []) as DescriptorMessage[]
            )
        })
    )
}

const collectFieldTypeNames = function (
    messages: readonly DescriptorMessage[]
): string[] {
    return messages.flatMap((message) => [
        ...(message.field ?? []).flatMap((field) =>
            field.type_name === undefined ? [] : [field.type_name]
        ),
        ...collectFieldTypeNames(message.nested_type ?? []),
    ])
}

describe.for(README_CASES)('README case `$name`: runtime and protoset', (readmeCase) => {
    const getRuntime = () => zodToRuntime(readmeCase.raw)

    test.for(readmeCase.messages)(
        'Testing that `$typeName` round trips a value its schema accepts',
        (sample, { expect }) => {
            const type = getRuntime().root.lookupType(sample.typeName)

            const decoded = type.decode(type.encode(sample.value as object).finish())

            expect(decoded).toStrictEqual(sample.value)
            expect(isAcceptedBySchema(sample, decoded)).toBe(true)
        }
    )

    test.for(readmeCase.calls)(
        'Testing that `$serviceName/$methodName` round trips its request and responses',
        (call, { expect }) => {
            const method = getRuntime().services[call.serviceName]?.[call.methodName]

            const request = method?.requestDeserialize(
                method.requestSerialize(call.request)
            ) as object
            const responses = call.responses.map((response) => ({
                ...(method?.responseDeserialize(
                    method.responseSerialize(response)
                ) as object),
            }))

            expect({ ...request }).toStrictEqual(call.request)
            expect(responses).toStrictEqual(call.responses)
        }
    )

    test('Testing that the protoset ends with the generated file, its imports shipped first', ({
        expect,
    }) => {
        const files = decodeDescriptorSet(getRuntime().protoset)
        const generated = files.at(-1)
        const shippedNames = files.slice(0, -1).map((file) => file.name)

        expect(generated?.name).toBe(
            `${readmeCase.raw.packageName.replaceAll('.', '/')}.proto`
        )
        expect(generated?.['package']).toBe(readmeCase.raw.packageName)

        for (const dependency of (generated?.['dependency'] ?? []) as string[]) {
            expect(shippedNames).toContain(dependency)
        }
    })

    test('Testing that the protoset declares every service, method and referenced type', ({
        expect,
    }) => {
        const files = decodeDescriptorSet(getRuntime().protoset)
        const generated = files.at(-1)!
        const declaredTypeNames = collectDeclaredTypeNames(files)
        const services = (generated['service'] ?? []) as DescriptorService[]

        expect(services.map((service) => service.name)).toStrictEqual(
            readmeCase.raw.services.map((service) => service.name)
        )

        for (const [index, service] of readmeCase.raw.services.entries()) {
            const methods = services[index]?.method ?? []

            expect(
                methods.map((method) => ({
                    name: method.name,
                    clientStreaming: method.client_streaming ?? false,
                    serverStreaming: method.server_streaming ?? false,
                }))
            ).toStrictEqual(
                service.functions.map((rpcFunction) => ({
                    name: rpcFunction.name,
                    clientStreaming: rpcFunction.inStream ?? false,
                    serverStreaming: rpcFunction.outStream ?? false,
                }))
            )

            for (const method of methods) {
                expect(declaredTypeNames).toContain(method.input_type)
                expect(declaredTypeNames).toContain(method.output_type)
            }
        }

        for (const typeName of collectFieldTypeNames(
            (generated['message_type'] ?? []) as DescriptorMessage[]
        )) {
            expect(declaredTypeNames).toContain(typeName)
        }

        for (const sample of readmeCase.messages) {
            expect(declaredTypeNames).toContain(`.${sample.typeName}`)
        }
    })
})
