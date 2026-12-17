---
'@czfabrics/zod-grpc': minor
---

**Breaking:** a map entry whose value is left off the wire decodes to the value's typed
default: an empty `Uint8Array` for `bytes`, instead of protobufjs's shared frozen `[]`,
`0n` for a `bigint` 64-bit value, instead of the number `0`, and an empty message for a
message value, instead of `null`.
