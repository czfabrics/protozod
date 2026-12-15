import type { Proto3RuntimeDefinition } from '#proto3_runtime/types/runtime'
import type { ServerMiddleware } from 'nice-grpc'
import type {
    ServerReflection,
    ServerReflectionService,
} from 'nice-grpc-server-reflection'

export type ZodRuntimeReflection = {
    definition: typeof ServerReflectionService
    implementation: ReturnType<typeof ServerReflection>
}

export type ZodRuntimeDefinition = Proto3RuntimeDefinition & {
    validation: ServerMiddleware
    protoset: Uint8Array
    reflection: ZodRuntimeReflection
}
