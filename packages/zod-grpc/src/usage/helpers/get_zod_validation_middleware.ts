import type { Proto3RawFile } from '@czfabrics/zod-to-proto'
import type { ServerMiddleware } from 'nice-grpc'
import { ServerError, Status } from 'nice-grpc'
import { prettifyError } from 'zod'
import { safeParse } from 'zod/v4/core'
import type { $ZodType, SomeType } from 'zod/v4/core'

type ZodMethodSchemas = {
    in?: SomeType
    out?: SomeType
}

const getMethodSchemas = function (
    raws: readonly Proto3RawFile[]
): Map<string, ZodMethodSchemas> {
    const methodSchemas = new Map<string, ZodMethodSchemas>()

    for (const raw of raws) {
        for (const service of raw.services) {
            for (const rpcFunction of service.functions) {
                methodSchemas.set(
                    `/${raw.packageName}.${service.name}/${rpcFunction.name}`,
                    {
                        in: rpcFunction.in?.schema,
                        out: rpcFunction.out?.schema,
                    }
                )
            }
        }
    }

    return methodSchemas
}

const parse = function <TValue>(
    schema: SomeType | undefined,
    value: TValue,
    status: Status
): TValue {
    if (schema === undefined) {
        return value
    }

    const result = safeParse(schema as $ZodType, value)

    if (!result.success) {
        throw new ServerError(status, prettifyError(result.error))
    }

    return result.data as TValue
}

const parseStream = async function* <TValue>(
    schema: SomeType | undefined,
    values: AsyncIterable<TValue>,
    status: Status
): AsyncGenerator<TValue, void, undefined> {
    for await (const value of values) {
        yield parse(schema, value, status)
    }
}

export const getZodValidationMiddleware = function (
    raws: Proto3RawFile | readonly Proto3RawFile[]
): ServerMiddleware {
    const methodSchemas = getMethodSchemas([raws].flat())

    return async function* (call, context) {
        const schemas = methodSchemas.get(call.method.path)

        if (schemas === undefined) {
            return yield* call.next(call.request, context)
        }

        const request = call.requestStream
            ? parseStream(schemas.in, call.request, Status.INVALID_ARGUMENT)
            : parse(schemas.in, call.request, Status.INVALID_ARGUMENT)

        if (call.responseStream) {
            yield* parseStream(schemas.out, call.next(request, context), Status.INTERNAL)
            return
        }

        return parse(schemas.out, yield* call.next(request, context), Status.INTERNAL)
    }
}
