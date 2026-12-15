import type { EffectRpcStatusError } from '#effect/classes/effect_rpc_status_error'
import { Cause, Option } from 'effect'
import { ServerError, Status } from 'nice-grpc'

export const getServerError = function (
    cause: Cause.Cause<EffectRpcStatusError>
): unknown {
    if (Cause.hasInterruptsOnly(cause)) {
        return new ServerError(Status.CANCELLED, 'The call was interrupted')
    }

    const error = Cause.findErrorOption(cause)

    if (Option.isSome(error)) {
        return new ServerError(error.value.status, error.value.details)
    }

    return Cause.squash(cause)
}
