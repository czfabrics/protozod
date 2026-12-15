import type { Observable } from 'rxjs'

export const observableToAsyncIterable = async function* <T>(
    observable: Observable<T>
): AsyncGenerator<T, void, undefined> {
    const values: T[] = []
    let isDone = false
    let failure: { error: unknown } | undefined
    let wake: (() => void) | undefined

    const subscription = observable.subscribe({
        next: (value) => {
            values.push(value)
            wake?.()
        },
        error: (error: unknown) => {
            failure = { error }
            wake?.()
        },
        complete: () => {
            isDone = true
            wake?.()
        },
    })

    try {
        while (true) {
            if (values.length > 0) {
                yield values.shift()!
                continue
            }

            if (failure !== undefined) {
                throw failure.error
            }

            if (isDone) {
                return
            }

            await new Promise<void>((resolve) => {
                wake = resolve
            })
            wake = undefined
        }
    } finally {
        subscription.unsubscribe()
    }
}
