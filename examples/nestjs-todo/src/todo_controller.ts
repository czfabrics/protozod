import { NestRpcMethod, type NestRpcInput } from '@czfabrics/zod-grpc/nestjs'
import { Controller } from '@nestjs/common'
import { Payload } from '@nestjs/microservices'
import { TodoContract } from './todo_contract'
import { TodoRepository } from './todo_repository'

@Controller()
export class TodoController {
    public constructor(private readonly todos: TodoRepository) {}

    @NestRpcMethod(TodoContract, 'CreateTodo')
    public createTodo(@Payload() input: NestRpcInput<typeof TodoContract, 'CreateTodo'>) {
        return this.todos.create(input.title)
    }

    @NestRpcMethod(TodoContract, 'ListTodos')
    public listTodos() {
        return { todos: this.todos.list() }
    }

    @NestRpcMethod(TodoContract, 'CompleteTodo')
    public completeTodo(
        @Payload() input: NestRpcInput<typeof TodoContract, 'CompleteTodo'>
    ) {
        return this.todos.complete(input.id)
    }

    @NestRpcMethod(TodoContract, 'DeleteTodo')
    public deleteTodo(@Payload() input: NestRpcInput<typeof TodoContract, 'DeleteTodo'>) {
        this.todos.delete(input.id)

        return {}
    }
}
