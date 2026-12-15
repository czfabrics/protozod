import type {
    AnyEffectRpcServiceClass,
    EffectRpcServiceClass,
} from '#effect/classes/effect_rpc_service'
import type { RpcServer } from '#usage/classes/rpc_server'
import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import { Effect, Layer } from 'effect'

// oxlint-disable-next-line typescript/no-explicit-any
type GetEffectRpcServiceRequirement<TService> =
    TService extends EffectRpcServiceClass<any, any, infer R> ? R : never

export type GetEffectRpcServicesRequirement<
    TServices extends readonly AnyEffectRpcServiceClass[],
> = GetEffectRpcServiceRequirement<TServices[number]>

export const EffectRpcServer = {
    layer: function <
        TContextExt extends RpcContextExt,
        const TServices extends readonly AnyEffectRpcServiceClass[],
    >(options: {
        rpcServer: RpcServer<TContextExt>
        services: TServices
        address: string
    }): Layer.Layer<never, never, GetEffectRpcServicesRequirement<TServices>> {
        return Layer.effectDiscard(
            Effect.gen(function* () {
                const runtimeContext =
                    yield* Effect.context<GetEffectRpcServicesRequirement<TServices>>()

                for (const Service of options.services) {
                    options.rpcServer.addService(new Service(runtimeContext))
                }

                options.rpcServer.loadServices()

                yield* Effect.acquireRelease(
                    Effect.promise(() =>
                        options.rpcServer.server.listen(options.address)
                    ),
                    () => Effect.promise(() => options.rpcServer.server.shutdown())
                )
            })
        )
    },
}
