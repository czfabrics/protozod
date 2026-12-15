import { Injectable } from '@nestjs/common'
import { RpcException } from '@nestjs/microservices'
import { Status } from 'nice-grpc'
import type { Todo } from './todo_contract'

@Injectable()
export class TodoRepository {
    readonly #todos = new Map<string, Todo>()

    public create(title: string): Todo {
        const todo = { id: crypto.randomUUID(), title, done: false }

        this.#todos.set(todo.id, todo)

        return todo
    }

    public list(): Todo[] {
        return [...this.#todos.values()]
    }

    public complete(id: string): Todo {
        const todo = { ...this.#get(id), done: true }

        this.#todos.set(id, todo)

        return todo
    }

    public delete(id: string): void {
        this.#get(id)
        this.#todos.delete(id)
    }

    #get(id: string): Todo {
        const todo = this.#todos.get(id)

        if (todo === undefined) {
            throw new RpcException({ code: Status.NOT_FOUND, message: `No todo ${id}` })
        }

        return todo
    }
}
