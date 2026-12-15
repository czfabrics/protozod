import { Data } from 'effect'
import type { Status } from 'nice-grpc'

export class EffectRpcStatusError extends Data.TaggedError('EffectRpcStatusError')<{
    status: Status
    details: string
}> {}
