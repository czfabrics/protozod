import { Proto3RuntimeDefaultAbsentValueStrategy } from '#proto3_runtime/classes/proto3_runtime_default_absent_value_strategy'
import type { RuntimeSettings } from '#usage/types/runtime_settings'
import { getFullUsageSettings } from '@czfabrics/zod-to-proto'

export const getFullRuntimeSettings = function (
    settings?: Partial<RuntimeSettings>
): RuntimeSettings {
    return {
        ...getFullUsageSettings(settings),
        absentValueStrategy:
            settings?.absentValueStrategy ??
            new Proto3RuntimeDefaultAbsentValueStrategy(),
    }
}
