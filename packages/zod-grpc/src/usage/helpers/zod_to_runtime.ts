import { Proto3ProtosetResolver } from '#proto3_protoset/classes/proto3_protoset_resolver'
import { mergeProtosets } from '#proto3_protoset/helpers/merge_protosets'
import { Proto3RuntimeResolver } from '#proto3_runtime/classes/proto3_runtime_resolver'
import { getFullRuntimeSettings } from '#usage/helpers/get_full_runtime_settings'
import { getZodValidationMiddleware } from '#usage/helpers/get_zod_validation_middleware'
import type { ZodRuntimeDefinition, ZodRuntimeReflection } from '#usage/types/runtime'
import type { RuntimeSettings } from '#usage/types/runtime_settings'
import { Proto3RawFile } from '@czfabrics/zod-to-proto'
import { ServerReflection, ServerReflectionService } from 'nice-grpc-server-reflection'

export const zodToRuntime = function (
    raws: Proto3RawFile | readonly Proto3RawFile[],
    settings?: Partial<RuntimeSettings>
): ZodRuntimeDefinition {
    const rawList = [raws].flat()
    const packageNames = new Set<string>()

    for (const { packageName } of rawList) {
        if (packageNames.has(packageName)) {
            throw new Error(`Package "${packageName}" is given more than once`)
        }

        packageNames.add(packageName)
    }

    const fullSettings = getFullRuntimeSettings(settings)
    const files = rawList.map((raw) => Proto3RawFile.into(raw, fullSettings))

    const runtimeResolver = new Proto3RuntimeResolver(fullSettings.absentValueStrategy)
    const protosetResolver = new Proto3ProtosetResolver()

    const runtime = runtimeResolver.resolveType(files)
    let protoset: Uint8Array | undefined
    let reflection: ZodRuntimeReflection | undefined

    return {
        ...runtime,
        validation: getZodValidationMiddleware(rawList),
        get protoset() {
            protoset ??= mergeProtosets(
                files.map((file) => protosetResolver.resolveType(file))
            )

            return protoset
        },
        get reflection() {
            reflection ??= {
                definition: ServerReflectionService,
                implementation: ServerReflection(
                    this.protoset,
                    Object.keys(runtime.services)
                ),
            }

            return reflection
        },
    }
}
