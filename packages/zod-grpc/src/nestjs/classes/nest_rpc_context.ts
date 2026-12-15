import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import { BaseRpcContext } from '@nestjs/microservices'
import type { CallContext, Metadata } from 'nice-grpc'

export class NestRpcContext<
    TContextExt extends RpcContextExt = {},
> extends BaseRpcContext<[CallContext & TContextExt]> {
    public getCallContext(): CallContext & TContextExt {
        return this.args[0]
    }

    public getMetadata(): Metadata {
        return this.args[0].metadata
    }
}
