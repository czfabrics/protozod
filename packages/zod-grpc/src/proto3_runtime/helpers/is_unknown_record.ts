import type { UnknownRecord } from '@czfabrics/zod-to-proto'

export const isUnknownRecord = function (value: unknown): value is UnknownRecord {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}
