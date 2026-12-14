import { Proto3Empty } from '#plugin/types/google_protobuf'
import { Proto3RuntimeDefaultAbsentValueStrategy } from '#proto3_runtime/classes/proto3_runtime_default_absent_value_strategy'
import { getFullTransformers } from '#usage/helpers/get_full_transformers'
import type { UsageSettings } from '#usage/types/settings'
import {
    getDefaultConversionReuseStrategies,
    getDefaultTransformationReuseStrategies,
} from '#zod_converter/helpers/get_default_reuse_strategies'

export const getFullUsageSettings = function (
    settings?: Partial<UsageSettings>
): UsageSettings {
    return {
        conversionReuseStrategies:
            settings?.conversionReuseStrategies ?? getDefaultConversionReuseStrategies(),
        transformers: settings?.transformers ?? getFullTransformers(),
        transformationReuseStrategies:
            settings?.transformationReuseStrategies ??
            getDefaultTransformationReuseStrategies(),
        protoVoidType: settings?.protoVoidType ?? Proto3Empty.useType(),
        absentValueStrategy:
            settings?.absentValueStrategy ??
            new Proto3RuntimeDefaultAbsentValueStrategy(),
    }
}
