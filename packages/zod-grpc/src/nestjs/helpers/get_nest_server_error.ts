import { ServerError, Status } from 'nice-grpc'

export const getNestServerError = function (error: unknown): ServerError {
    if (error instanceof ServerError) {
        return error
    }

    const { code, message, details } = (
        typeof error === 'object' && error !== null ? error : {}
    ) as { code?: unknown; message?: unknown; details?: unknown }
    const description = String(message ?? details ?? 'Internal server error')

    return typeof code === 'number'
        ? new ServerError(code, description)
        : new ServerError(Status.INTERNAL, description)
}
