import type { Proto3RuntimeAbsentValueStrategy } from '#proto3_runtime/types/absent_value'
import type { UsageSettings } from '@czfabrics/zod-to-proto'

export type RuntimeSettings = UsageSettings & {
    absentValueStrategy: Proto3RuntimeAbsentValueStrategy
}
