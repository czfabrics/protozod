import { NEST_RPC_TRANSPORT } from '#nestjs/types/nest_rpc_transport_id'
import { RpcContract, type RpcContractFunctions } from '#usage/types/rpc_contract'
import { MessagePattern } from '@nestjs/microservices'

export type NestRpcMethodExtras = { contract: RpcContract; name: string }

export const NestRpcMethod = function <const TFunctions extends RpcContractFunctions>(
    contract: RpcContract<TFunctions>,
    name: keyof TFunctions & string
): MethodDecorator {
    return MessagePattern(
        { service: RpcContract.getFullName(contract), rpc: name },
        NEST_RPC_TRANSPORT,
        { contract, name } satisfies NestRpcMethodExtras
    )
}
