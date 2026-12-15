import type { SomeType } from 'zod/v4/core'

export type RpcHttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete'

export type RpcFunctionContext<
    TInput extends SomeType = SomeType,
    TOutput extends SomeType = SomeType,
> = {
    name: string
    description?: string | string[]
    input?: TInput
    output?: TOutput
    inStream?: boolean
    outStream?: boolean
    http?: {
        method: RpcHttpMethod
        suffixPath?: string
    }
}
