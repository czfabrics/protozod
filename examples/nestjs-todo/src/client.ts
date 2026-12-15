import 'reflect-metadata'

import { RpcClient } from '@czfabrics/zod-grpc'
import { InjectNestRpcClient, NestRpcClientModule } from '@czfabrics/zod-grpc/nestjs'
import { Injectable, Logger, Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { ClientError } from 'nice-grpc'
import { TodoContract } from './todo_contract'

@Injectable()
class TodoScenario {
    readonly #logger = new Logger(TodoScenario.name)

    public constructor(
        @InjectNestRpcClient(TodoContract)
        private readonly todos: RpcClient<typeof TodoContract>
    ) {}

    public async run(): Promise<void> {
        const groceries = await this.todos.CreateTodo({ title: 'Buy groceries' })
        const laundry = await this.todos.CreateTodo({ title: 'Do the laundry' })

        await this.todos.CompleteTodo({ id: groceries.id })
        await this.todos.DeleteTodo({ id: laundry.id })

        const { todos } = await this.todos.ListTodos()

        this.#logger.log(todos)

        try {
            await this.todos.CompleteTodo({ id: 'unknown' })
        } catch (error) {
            if (!(error instanceof ClientError)) {
                throw error
            }

            this.#logger.warn(
                `CompleteTodo failed with status ${error.code}: ${error.details}`
            )
        }
    }
}

@Module({
    imports: [
        NestRpcClientModule.register({
            contract: TodoContract,
            address: process.env['ADDRESS'] ?? 'localhost:50051',
        }),
    ],
    providers: [TodoScenario],
})
class TodoClientModule {}

const app = await NestFactory.createApplicationContext(TodoClientModule)

await app.get(TodoScenario).run()
await app.close()
