export const percentile = function (sorted: ArrayLike<number>, ratio: number): number {
    if (sorted.length === 0) {
        return Number.NaN
    }

    return sorted[Math.min(sorted.length - 1, Math.floor(ratio * sorted.length))]!
}

export const median = function (values: number[]): number {
    return percentile(
        [...values].sort((a, b) => a - b),
        0.5
    )
}

export const summarize = function (values: number[]) {
    const sorted = [...values].sort((a, b) => a - b)

    return {
        min: sorted[0] ?? Number.NaN,
        median: percentile(sorted, 0.5),
        p95: percentile(sorted, 0.95),
        max: sorted[sorted.length - 1] ?? Number.NaN,
    }
}

export type Summary = ReturnType<typeof summarize>
