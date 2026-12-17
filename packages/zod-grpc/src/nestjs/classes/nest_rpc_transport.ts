import { NestRpcContext } from '#nestjs/classes/nest_rpc_context'
import { getNestServerError } from '#nestjs/helpers/get_nest_server_error'
import { observableToAsyncIterable } from '#nestjs/helpers/observable_to_async_iterable'
import type { NestRpcMethodExtras } from '#nestjs/types/nest_rpc_method'
import { NEST_RPC_TRANSPORT } from '#nestjs/types/nest_rpc_transport_id'
import { RpcServer } from '#usage/classes/rpc_server'
import { RpcService } from '#usage/classes/rpc_service'
import { createRpcServer } from '#usage/helpers/create_rpc_server'
import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import { RpcContract, type RpcContractFunction } from '#usage/types/rpc_contract'
import type { RuntimeSettings } from '#usage/types/runtime_settings'
import {
    Server,
    type CustomTransportStrategy,
    type MessageHandler,
} from '@nestjs/microservices'
import type { CallContext, Server as GrpcServer } from 'nice-grpc'
import { from, lastValueFrom, type Observable } from 'rxjs'

export type NestRpcTransportOptions<TContextExt extends RpcContextExt = {}> = {
    address: string
    server?: GrpcServer<TContextExt>
    settings?: Partial<RuntimeSettings>
}

type NestRpcContractHandlers = {
    contract: RpcContract
    handlers: Record<string, MessageHandler>
}

export class NestRpcTransport<TContextExt extends RpcContextExt = {}>
    extends Server
    implements CustomTransportStrategy
{
    public override readonly transportId = NEST_RPC_TRANSPORT
    public readonly rpcServer: RpcServer<TContextExt>

    public constructor(private readonly options: NestRpcTransportOptions<TContextExt>) {
        super()

        this.rpcServer = new RpcServer(
            options.server ?? (createRpcServer() as GrpcServer<TContextExt>),
            options.settings
        )
    }

    public async listen(callback: (error?: unknown) => void): Promise<void> {
        try {
            const contracts = new Map<string, NestRpcContractHandlers>()

            for (const handler of this.getHandlers().values()) {
                const extras = handler.extras as NestRpcMethodExtras | undefined

                if (extras === undefined) {
                    continue
                }

                const fullName = RpcContract.getFullName(extras.contract)
                const entry = contracts.get(fullName) ?? {
                    contract: extras.contract,
                    handlers: {},
                }

                entry.handlers[extras.name] = handler
                contracts.set(fullName, entry)
            }

            for (const { contract, handlers } of contracts.values()) {
                const missing = Object.keys(contract.functions).filter(
                    (name) => !(name in handlers)
                )

                if (missing.length > 0) {
                    throw new Error(
                        `"${RpcContract.getFullName(contract)}" has no @NestRpcMethod for ${missing.join(', ')}`
                    )
                }

                const Service = RpcService.implement(
                    contract,
                    { with: [] },
                    Object.fromEntries(
                        Object.entries(contract.functions).map(([name, rpcFunction]) => [
                            name,
                            this.#adapt(rpcFunction, handlers[name]!),
                        ])
                    ) as never
                )

                this.rpcServer.addService(new Service() as never)
            }

            this.rpcServer.loadServices()
            await this.rpcServer.server.listen(this.options.address)
            callback()
        } catch (error) {
            callback(error)
        }
    }

    #adapt(rpcFunction: RpcContractFunction, handler: MessageHandler): unknown {
        const invoke = async (
            request: unknown,
            callContext: CallContext
        ): Promise<Observable<unknown>> => {
            const payload =
                rpcFunction.inStream === true
                    ? from(request as AsyncIterable<unknown>)
                    : request

            return this.transformToObservable(
                await handler(payload, new NestRpcContext([callContext]))
            )
        }

        const answer =
            rpcFunction.outStream === true
                ? async function* (request: unknown, callContext: CallContext) {
                      try {
                          yield* observableToAsyncIterable(
                              await invoke(request, callContext)
                          )
                      } catch (error) {
                          throw getNestServerError(error)
                      }
                  }
                : async (request: unknown, callContext: CallContext) => {
                      try {
                          return await lastValueFrom(await invoke(request, callContext), {
                              defaultValue: {},
                          })
                      } catch (error) {
                          throw getNestServerError(error)
                      }
                  }
        const hasInput = rpcFunction.input !== undefined || rpcFunction.inStream === true

        return hasInput ? answer : (callContext: CallContext) => answer({}, callContext)
    }

    public close(): Promise<void> {
        return this.rpcServer.server.shutdown()
    }

    public on(): never {
        throw new Error('NestRpcTransport does not support event listeners')
    }

    public unwrap<T>(): T {
        return this.rpcServer.server as T
    }
}
