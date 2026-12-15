import { RpcClient, type RpcClientOptions } from '#usage/types/rpc_client'
import { RpcContract, type RpcContractFunctions } from '#usage/types/rpc_contract'
import { Inject, Module, type DynamicModule } from '@nestjs/common'
import { createChannel, type Channel } from 'nice-grpc'

export const getNestRpcClientToken = function (contract: RpcContract): string {
    return `NestRpcClient:${RpcContract.getFullName(contract)}`
}

export const InjectNestRpcClient = function (
    contract: RpcContract
): PropertyDecorator & ParameterDecorator {
    return Inject(getNestRpcClientToken(contract))
}

@Module({})
export class NestRpcClientModule {
    public static register<const TFunctions extends RpcContractFunctions>(registration: {
        contract: RpcContract<TFunctions>
        address: string
        options?: RpcClientOptions
    }): DynamicModule {
        const token = getNestRpcClientToken(registration.contract)
        const channelToken = `${token}:channel`

        return {
            module: NestRpcClientModule,
            providers: [
                {
                    provide: channelToken,
                    useFactory: () => createChannel(registration.address),
                },
                {
                    provide: token,
                    inject: [channelToken],
                    useFactory: (channel: Channel) =>
                        RpcClient.new(
                            registration.contract,
                            channel,
                            registration.options
                        ),
                },
                {
                    provide: `${token}:closer`,
                    inject: [channelToken],
                    useFactory: (channel: Channel) => ({
                        onModuleDestroy: () => channel.close(),
                    }),
                },
            ],
            exports: [token],
        }
    }
}
