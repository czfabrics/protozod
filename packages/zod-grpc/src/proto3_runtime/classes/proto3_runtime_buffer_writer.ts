import protobuf from 'protobufjs'

const INITIAL_BUFFER_SIZE = 64 * 1024

const MAX_RETAINED_BUFFER_SIZE = 1024 * 1024

const SHORT_STRING_LENGTH = 40

let retainedBuffer: Buffer | undefined

export class Proto3RuntimeBufferWriter extends protobuf.Writer {
    private buffer: Buffer
    private position = 0
    private readonly forkPositions: number[] = []

    static {
        //// protobufjs's constructor assigns `len`, which the setter has to absorb
        Object.defineProperty(this.prototype, 'len', {
            get(this: Proto3RuntimeBufferWriter): number {
                return this.position
            },
            set(): void {},
        })
    }

    public constructor() {
        super()
        this.buffer = retainedBuffer ?? Buffer.allocUnsafe(INITIAL_BUFFER_SIZE)
        retainedBuffer = undefined
    }

    public static override create(): Proto3RuntimeBufferWriter {
        return new Proto3RuntimeBufferWriter()
    }

    private reserve(size: number): void {
        if (this.position + size <= this.buffer.length) {
            return
        }

        const buffer = Buffer.allocUnsafe(
            Math.max(this.buffer.length * 2, this.position + size)
        )

        this.buffer.copy(buffer, 0, 0, this.position)
        this.buffer = buffer
    }

    private writeVarint32(value: number): void {
        const buffer = this.buffer
        let position = this.position

        while (value > 127) {
            buffer[position++] = (value & 127) | 128
            value >>>= 7
        }

        buffer[position++] = value
        this.position = position
    }

    private writeVarint64(bits: protobuf.util.LongBits): void {
        this.reserve(10)

        const buffer = this.buffer
        let position = this.position
        let lo = bits.lo
        let hi = bits.hi

        while (hi !== 0) {
            buffer[position++] = (lo & 127) | 128
            lo = ((lo >>> 7) | (hi << 25)) >>> 0
            hi >>>= 7
        }

        while (lo > 127) {
            buffer[position++] = (lo & 127) | 128
            lo >>>= 7
        }

        buffer[position++] = lo
        this.position = position
    }

    private writeFixed32(value: number): void {
        const buffer = this.buffer
        const position = this.position

        buffer[position] = value & 255
        buffer[position + 1] = (value >>> 8) & 255
        buffer[position + 2] = (value >>> 16) & 255
        buffer[position + 3] = value >>> 24
        this.position = position + 4
    }

    private getVarintSize(value: number): number {
        return value < 128
            ? 1
            : value < 16384
              ? 2
              : value < 2097152
                ? 3
                : value < 268435456
                  ? 4
                  : 5
    }

    private writeDelimitedLength(lengthPosition: number): void {
        const start = lengthPosition + 1
        const length = this.position - start

        if (length < 128) {
            this.buffer[lengthPosition] = length

            return
        }

        const extraSize = this.getVarintSize(length) - 1

        this.reserve(extraSize)
        this.buffer.copyWithin(start + extraSize, start, this.position)
        this.position = lengthPosition
        this.writeVarint32(length)
        this.position += length
    }

    public override uint32(value: number): this {
        this.reserve(5)
        this.writeVarint32(value >>> 0)

        return this
    }

    public override int32(value: number): this {
        if (value < 0) {
            this.writeVarint64(protobuf.util.LongBits.fromNumber(value))

            return this
        }

        return this.uint32(value)
    }

    public override sint32(value: number): this {
        return this.uint32(((value << 1) ^ (value >> 31)) >>> 0)
    }

    public override uint64(value: protobuf.Long | number | string): this {
        if (typeof value === 'number' && value >= 0 && value < 4294967296) {
            return this.uint32(value)
        }

        this.writeVarint64(protobuf.util.LongBits.from(value))

        return this
    }

    public override int64(value: protobuf.Long | number | string): this {
        return this.uint64(value)
    }

    public override sint64(value: protobuf.Long | number | string): this {
        this.writeVarint64(protobuf.util.LongBits.from(value).zzEncode())

        return this
    }

    public override bool(value: boolean): this {
        this.reserve(1)
        this.buffer[this.position++] = value ? 1 : 0

        return this
    }

    public override fixed32(value: number): this {
        this.reserve(4)
        this.writeFixed32(value >>> 0)

        return this
    }

    public override sfixed32(value: number): this {
        return this.fixed32(value)
    }

    public override fixed64(value: protobuf.Long | number | string): this {
        const bits = protobuf.util.LongBits.from(value)

        this.reserve(8)
        this.writeFixed32(bits.lo)
        this.writeFixed32(bits.hi)

        return this
    }

    public override sfixed64(value: protobuf.Long | number | string): this {
        return this.fixed64(value)
    }

    public override float(value: number): this {
        this.reserve(4)
        protobuf.util.float.writeFloatLE(value, this.buffer, this.position)
        this.position += 4

        return this
    }

    public override double(value: number): this {
        this.reserve(8)
        protobuf.util.float.writeDoubleLE(value, this.buffer, this.position)
        this.position += 8

        return this
    }

    public override bytes(value: Uint8Array | string): this {
        const bytes = typeof value === 'string' ? Buffer.from(value, 'base64') : value

        this.uint32(bytes.length)
        this.reserve(bytes.length)
        this.buffer.set(bytes, this.position)
        this.position += bytes.length

        return this
    }

    public override string(value: string): this {
        if (typeof value !== 'string') {
            throw new TypeError(`Cannot write a ${typeof value} as a string`)
        }

        const lengthPosition = this.position

        this.reserve(value.length * 3 + 5)
        this.position = lengthPosition + 1
        //// protobufjs encodes short strings itself, and a lone surrogate differently from Buffer
        this.position +=
            value.length < SHORT_STRING_LENGTH
                ? protobuf.util.utf8.write(value, this.buffer, this.position)
                : this.buffer.write(value, this.position)
        this.writeDelimitedLength(lengthPosition)

        return this
    }

    public override fork(): this {
        this.reserve(1)
        this.forkPositions.push(this.position++)

        return this
    }

    public override reset(): this {
        this.position = this.forkPositions.pop() ?? 0

        return this
    }

    public override ldelim(): this {
        const lengthPosition = this.forkPositions.pop()

        if (lengthPosition === undefined) {
            this.reserve(1)
            this.buffer.copyWithin(1, 0, this.position)
            this.position++
            this.writeDelimitedLength(0)

            return this
        }

        this.writeDelimitedLength(lengthPosition)

        return this
    }

    public override finish(): Buffer {
        const openForkCount = this.forkPositions.length
        const result = Buffer.allocUnsafe(this.position)

        this.buffer.copy(result, 0, 0, this.position)

        if (
            this.buffer.length >= INITIAL_BUFFER_SIZE &&
            this.buffer.length <= MAX_RETAINED_BUFFER_SIZE
        ) {
            retainedBuffer = this.buffer
            this.buffer = Buffer.allocUnsafe(0)
        }

        this.position = 0
        this.forkPositions.length = 0

        if (openForkCount > 0) {
            throw new Error(`Cannot finish a writer with ${openForkCount} open fork(s)`)
        }

        return result
    }
}
