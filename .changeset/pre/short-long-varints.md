---
'@czfabrics/zod-grpc': patch
---

A 64-bit integer field decoded as a number reads a small value straight off the wire
instead of building a `Long` first: messages full of `z.int()` fields decode up to a
fifth faster, with the same values and the same errors.
