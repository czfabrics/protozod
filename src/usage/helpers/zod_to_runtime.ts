import { Proto3RuntimeResolver } from '#proto3_runtime/classes/proto3_runtime_resolver'
import { getFullUsageSettings } from '#usage/helpers/get_full_usage_settings'
import { getZodValidationMiddleware } from '#usage/helpers/get_zod_validation_middleware'
import { Proto3RawFile } from '#usage/types/file'
import type { ZodRuntimeDefinition } from '#usage/types/runtime'
import type { UsageSettings } from '#usage/types/settings'

export const zodToRuntime = function (
    raw: Proto3RawFile,
    settings?: Partial<UsageSettings>
): ZodRuntimeDefinition {
    const file = Proto3RawFile.into(raw, getFullUsageSettings(settings))

    const resolver = new Proto3RuntimeResolver()

    return { ...resolver.resolveType(file), validation: getZodValidationMiddleware(raw) }
}
