import type { Proto3RuntimeDefinition } from '#proto3_runtime/types/runtime'
import type { ServerMiddleware } from 'nice-grpc'

export type ZodRuntimeDefinition = Proto3RuntimeDefinition & {
    validation: ServerMiddleware
}
