---
'@czfabrics/zod-grpc': minor
---

**Breaking:** a map with `bool` keys encodes the key `false` as false. It was encoded as
true, so `{ true: 'a', false: 'b' }` came back as `{ true: 'b' }`.
