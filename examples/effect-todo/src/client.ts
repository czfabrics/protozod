import { EffectRpcClient } from '@czfabrics/zod-grpc/effect'
import { Effect } from 'effect'
import { createChannel } from 'nice-grpc'
import { TodoContract } from './todo_contract'

const channel = createChannel(process.env['ADDRESS'] ?? 'localhost:50051')
const client = EffectRpcClient.new(TodoContract, channel)

const program = Effect.gen(function* () {
    const groceries = yield* client.CreateTodo({ title: 'Buy groceries' })
    const laundry = yield* client.CreateTodo({ title: 'Do the laundry' })

    yield* client.CompleteTodo({ id: groceries.id })
    yield* client.DeleteTodo({ id: laundry.id })

    const { todos } = yield* client.ListTodos()

    yield* Effect.log('Todos', todos)

    yield* client
        .CompleteTodo({ id: 'unknown' })
        .pipe(
            Effect.catchTag('EffectRpcStatusError', (error) =>
                Effect.log(
                    `CompleteTodo failed with status ${error.status}: ${error.details}`
                )
            )
        )
}).pipe(Effect.ensuring(Effect.sync(() => channel.close())))

await Effect.runPromise(program)
