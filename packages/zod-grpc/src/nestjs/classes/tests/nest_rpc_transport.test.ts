import 'reflect-metadata'

import {
    getNestRpcClientToken,
    NestRpcClientModule,
} from '#nestjs/classes/nest_rpc_client_module'
import { NestRpcContext } from '#nestjs/classes/nest_rpc_context'
import { NestRpcTransport } from '#nestjs/classes/nest_rpc_transport'
import { NestRpcMethod } from '#nestjs/types/nest_rpc_method'
import type { NestRpcInput, NestRpcOutput } from '#nestjs/types/nest_rpc_payload'
import { RpcClient } from '#usage/types/rpc_client'
import { RpcContract } from '#usage/types/rpc_contract'
import {
    Controller,
    Injectable,
    Module,
    UseGuards,
    type CanActivate,
    type ExecutionContext,
    type INestApplicationContext,
    type INestMicroservice,
} from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { Ctx, Payload, RpcException } from '@nestjs/microservices'
import { createChannel, Metadata, Status } from 'nice-grpc'
import type { Channel } from 'nice-grpc'
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { map, of, range, reduce } from 'rxjs'
import { afterAll, beforeAll, describe, test } from 'vitest'
import { z } from 'zod'

const CounterContract = RpcContract.new({
    name: 'CounterService',
    packageName: 'services.nest_counter.v1',
    functions: {
        Add: {
            input: z.object({ left: z.string().transform(Number), right: z.int() }),
            output: z.object({
                sum: z.int(),
                user: z.string(),
                label: z.string().default('sum'),
            }),
        },
        CountUp: {
            input: z.object({ to: z.int().min(1) }),
            output: z.object({ value: z.int() }),
            outStream: true,
        },
        Total: {
            input: z.object({ value: z.int() }),
            inStream: true,
            output: z.object({ total: z.int() }),
        },
        Reset: {},
        Find: {
            input: z.object({ id: z.string() }),
            output: z.object({ id: z.string() }),
        },
    },
})

const IncompleteContract = RpcContract.new({
    name: 'IncompleteService',
    packageName: 'services.nest_incomplete.v1',
    functions: {
        Ping: {},
        Pong: {},
    },
})

@Injectable()
class AuthGuard implements CanActivate {
    public canActivate(context: ExecutionContext): boolean {
        const authorization = context
            .switchToRpc()
            .getContext<NestRpcContext>()
            .getMetadata()
            .get('authorization')

        if (authorization === undefined) {
            throw new RpcException({
                code: Status.UNAUTHENTICATED,
                message: 'Missing authorization',
            })
        }

        return true
    }
}

@Controller()
class CounterController {
    @UseGuards(AuthGuard)
    @NestRpcMethod(CounterContract, 'Add')
    public add(
        @Payload() input: NestRpcInput<typeof CounterContract, 'Add'>,
        @Ctx() context: NestRpcContext
    ): NestRpcOutput<typeof CounterContract, 'Add'> {
        return {
            sum: input.left + input.right,
            user: context.getMetadata().get('authorization') ?? '',
        }
    }

    @NestRpcMethod(CounterContract, 'CountUp')
    public countUp(
        @Payload() input: NestRpcInput<typeof CounterContract, 'CountUp'>
    ): NestRpcOutput<typeof CounterContract, 'CountUp'> {
        return range(1, input.to).pipe(map((value) => ({ value })))
    }

    @NestRpcMethod(CounterContract, 'Total')
    public total(
        @Payload() inputs: NestRpcInput<typeof CounterContract, 'Total'>
    ): NestRpcOutput<typeof CounterContract, 'Total'> {
        return inputs.pipe(
            reduce((total, input) => total + input.value, 0),
            map((total) => ({ total }))
        )
    }

    @NestRpcMethod(CounterContract, 'Reset')
    public reset(): NestRpcOutput<typeof CounterContract, 'Reset'> {
        return of({})
    }

    @NestRpcMethod(CounterContract, 'Find')
    public find(): NestRpcOutput<typeof CounterContract, 'Find'> {
        throw new RpcException({ code: Status.NOT_FOUND, message: 'Missing' })
    }
}

@Controller()
class IncompleteController {
    @NestRpcMethod(IncompleteContract, 'Ping')
    public ping(): NestRpcOutput<typeof IncompleteContract, 'Ping'> {
        return {}
    }
}

@Module({ controllers: [CounterController], providers: [AuthGuard] })
class CounterModule {}

@Module({ controllers: [IncompleteController] })
class IncompleteModule {}

const getSocketAddress = function (name: string): string {
    const path = join(tmpdir(), `zod-grpc-nest-${name}-${process.pid}.sock`)

    rmSync(path, { force: true })

    return `unix://${path}`
}

describe('NestRpcTransport', () => {
    const address = getSocketAddress('counter')
    let app: INestMicroservice
    let clientApp: INestApplicationContext | undefined
    let channel: Channel

    const getClient = function (authorization?: string) {
        return RpcClient.new(CounterContract, channel, {
            callOptions: {
                metadata:
                    authorization === undefined ? undefined : Metadata({ authorization }),
            },
        })
    }

    beforeAll(async () => {
        app = await NestFactory.createMicroservice(CounterModule, {
            strategy: new NestRpcTransport({ address }),
            logger: false,
        })
        await app.listen()

        channel = createChannel(address)
    })

    afterAll(async () => {
        channel.close()
        await clientApp?.close()
        await app.close()
    })

    test('Testing that a unary call answers the handler value parsed by the output schema', async ({
        expect,
    }) => {
        await expect(
            getClient('alice').Add({ left: '40', right: 2 })
        ).resolves.toStrictEqual({ sum: 42, user: 'alice', label: 'sum' })
    })

    test('Testing that a guard runs inside the transport and rejects a call', async ({
        expect,
    }) => {
        await expect(getClient().Add({ left: '1', right: 1 })).rejects.toMatchObject({
            code: Status.UNAUTHENTICATED,
            details: 'Missing authorization',
        })
    })

    test('Testing that an RpcException answers with its code and message', async ({
        expect,
    }) => {
        await expect(getClient().Find({ id: '42' })).rejects.toMatchObject({
            code: Status.NOT_FOUND,
            details: 'Missing',
        })
    })

    test('Testing that a returned Observable is streamed', async ({ expect }) => {
        await expect(
            Array.fromAsync(getClient().CountUp({ to: 3 }))
        ).resolves.toStrictEqual([{ value: 1 }, { value: 2 }, { value: 3 }])
    })

    test('Testing that a streamed request is received as an Observable', async ({
        expect,
    }) => {
        const values = async function* () {
            yield { value: 1 }
            yield { value: 2 }
            yield { value: 3 }
        }

        await expect(getClient().Total(values())).resolves.toStrictEqual({ total: 6 })
    })

    test('Testing that a call without input needs no request', async ({ expect }) => {
        await expect(getClient().Reset()).resolves.toEqual({})
    })

    test('Testing that a contract function without @NestRpcMethod makes listen fail', async ({
        expect,
    }) => {
        const incompleteApp = await NestFactory.createMicroservice(IncompleteModule, {
            strategy: new NestRpcTransport({ address: getSocketAddress('incomplete') }),
            logger: false,
        })

        try {
            await expect(incompleteApp.listen()).rejects.toThrow(
                '"services.nest_incomplete.v1.IncompleteService" has no @NestRpcMethod for Pong'
            )
        } finally {
            await incompleteApp.close()
        }
    })

    test('Testing that the client module provides a client for the contract', async ({
        expect,
    }) => {
        @Module({
            imports: [
                NestRpcClientModule.register({ contract: CounterContract, address }),
            ],
        })
        class ClientModule {}

        clientApp = await NestFactory.createApplicationContext(ClientModule, {
            logger: false,
        })

        const client = clientApp.get<RpcClient<typeof CounterContract>>(
            getNestRpcClientToken(CounterContract)
        )

        await expect(client.Reset()).resolves.toEqual({})
    })
})
