---
'@czfabrics/zod-grpc': patch
---

A runtime message no longer has protobufjs generate the codecs it replaces, which made
the first call to a method several times slower than the next ones. `verify`,
`fromObject` and `toObject` still work, and generate theirs on first use.
