import { RpcContract } from '@czfabrics/zod-grpc'
import { setProtoMeta } from '@czfabrics/zod-to-proto'
import z from 'zod'

export const Todo = setProtoMeta(
    z.object({ id: z.string(), title: z.string(), done: z.boolean() }),
    { protoDefinitionName: 'Todo' }
)

export type Todo = z.output<typeof Todo>

export const TodoContract = RpcContract.new({
    name: 'TodoService',
    packageName: 'examples.todo.v1',
    functions: {
        CreateTodo: {
            input: z.object({ title: z.string().trim().min(1) }),
            output: Todo,
        },
        ListTodos: {
            output: z.object({ todos: z.array(Todo) }),
        },
        CompleteTodo: {
            input: z.object({ id: z.string() }),
            output: Todo,
        },
        DeleteTodo: {
            input: z.object({ id: z.string() }),
        },
    },
})
