import { RpcServer } from '@czfabrics/zod-grpc'
import { EffectRpcServer, EffectRpcService } from '@czfabrics/zod-grpc/effect'
import { Effect, Layer } from 'effect'
import { createServer } from 'nice-grpc'
import { TodoContract } from './todo_contract'
import { TodoRepository } from './todo_repository'

const TodoService = EffectRpcService.withContext<{}, TodoRepository>().implement(
    TodoContract,
    { with: [] },
    {
        CreateTodo: (input) =>
            Effect.gen(function* () {
                return yield* (yield* TodoRepository).create(input.title)
            }),
        ListTodos: () =>
            Effect.gen(function* () {
                return { todos: yield* (yield* TodoRepository).list }
            }),
        CompleteTodo: (input) =>
            Effect.gen(function* () {
                return yield* (yield* TodoRepository).complete(input.id)
            }),
        DeleteTodo: (input) =>
            Effect.gen(function* () {
                yield* (yield* TodoRepository).delete(input.id)

                return {}
            }),
    }
)

const address = process.env['ADDRESS'] ?? '0.0.0.0:50051'

Layer.launch(
    EffectRpcServer.layer({
        rpcServer: new RpcServer(createServer()),
        services: [TodoService],
        address,
    }).pipe(Layer.provide(TodoRepository.layer))
).pipe(Effect.runFork)

console.log(`TodoService listening on ${address}`)
