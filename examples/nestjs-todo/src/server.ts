import 'reflect-metadata'

import { NestRpcTransport } from '@czfabrics/zod-grpc/nestjs'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { TodoController } from './todo_controller'
import { TodoRepository } from './todo_repository'

@Module({ controllers: [TodoController], providers: [TodoRepository] })
class TodoModule {}

const address = process.env['ADDRESS'] ?? '0.0.0.0:50051'

const app = await NestFactory.createMicroservice(TodoModule, {
    strategy: new NestRpcTransport({ address }),
})

app.enableShutdownHooks()

await app.listen()

console.log(`TodoService listening on ${address}`)
