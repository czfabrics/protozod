import { Proto3ProtosetResolver } from '#proto3_protoset/classes/proto3_protoset_resolver'
import { Proto3RuntimeResolver } from '#proto3_runtime/classes/proto3_runtime_resolver'
import { getFullUsageSettings } from '#usage/helpers/get_full_usage_settings'
import { getZodValidationMiddleware } from '#usage/helpers/get_zod_validation_middleware'
import { Proto3RawFile } from '#usage/types/file'
import type { ZodRuntimeDefinition } from '#usage/types/runtime'
import type { UsageSettings } from '#usage/types/settings'
import { ServerReflection, ServerReflectionService } from 'nice-grpc-server-reflection'

export const zodToRuntime = function (
    raw: Proto3RawFile,
    settings?: Partial<UsageSettings>
): ZodRuntimeDefinition {
    const fullSettings = getFullUsageSettings(settings)
    const file = Proto3RawFile.into(raw, fullSettings)

    const runtimeResolver = new Proto3RuntimeResolver(fullSettings.absentValueStrategy)
    const protosetResolver = new Proto3ProtosetResolver()

    const runtime = runtimeResolver.resolveType(file)
    const protoset = protosetResolver.resolveType(file)

    return {
        ...runtime,
        validation: getZodValidationMiddleware(raw),
        protoset,
        reflection: {
            definition: ServerReflectionService,
            implementation: ServerReflection(protoset, Object.keys(runtime.services)),
        },
    }
}
