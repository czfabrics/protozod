import { EffectRpcStatusError } from '@czfabrics/zod-grpc/effect'
import { Context, Effect, Layer, Ref } from 'effect'
import { Status } from 'nice-grpc'
import type { Todo } from './todo_contract'

const getNotFoundError = (id: string) =>
    new EffectRpcStatusError({ status: Status.NOT_FOUND, details: `No todo ${id}` })

export class TodoRepository extends Context.Service<
    TodoRepository,
    {
        create: (title: string) => Effect.Effect<Todo>
        list: Effect.Effect<Todo[]>
        complete: (id: string) => Effect.Effect<Todo, EffectRpcStatusError>
        delete: (id: string) => Effect.Effect<void, EffectRpcStatusError>
    }
>()('TodoRepository') {
    public static readonly layer = Layer.effect(
        TodoRepository,
        Effect.gen(function* () {
            const todos = yield* Ref.make(new Map<string, Todo>())

            return {
                create: (title) =>
                    Ref.modify(todos, (current) => {
                        const todo = { id: crypto.randomUUID(), title, done: false }

                        return [todo, new Map(current).set(todo.id, todo)]
                    }),
                list: Effect.map(Ref.get(todos), (current) => [...current.values()]),
                complete: (id) =>
                    Effect.flatMap(Ref.get(todos), (current) => {
                        const todo = current.get(id)

                        if (todo === undefined) {
                            return Effect.fail(getNotFoundError(id))
                        }

                        const completed = { ...todo, done: true }

                        return Effect.as(
                            Ref.set(todos, new Map(current).set(id, completed)),
                            completed
                        )
                    }),
                delete: (id) =>
                    Effect.flatMap(Ref.get(todos), (current) => {
                        if (!current.has(id)) {
                            return Effect.fail(getNotFoundError(id))
                        }

                        const next = new Map(current)

                        next.delete(id)

                        return Ref.set(todos, next)
                    }),
            }
        })
    )
}
