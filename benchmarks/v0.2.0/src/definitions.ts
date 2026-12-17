import * as generatedServices from './.gen/index.services'
import type { TsProtoServiceDefinition } from 'nice-grpc'

const isRecord = function (value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export const findServiceDefinitions = function (): Record<
    string,
    TsProtoServiceDefinition
> {
    const objects: Record<string, unknown>[] = [generatedServices]
    const definitions: Record<string, TsProtoServiceDefinition> = {}

    while (objects.length > 0) {
        for (const [key, value] of Object.entries(objects.shift()!)) {
            if (!isRecord(value)) {
                continue
            }

            if (key.endsWith('Definition')) {
                definitions[value.fullName as string] =
                    value as unknown as TsProtoServiceDefinition
            } else {
                objects.push(value)
            }
        }
    }

    return definitions
}
