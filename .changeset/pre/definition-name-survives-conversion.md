---
'@czfabrics/zod-to-proto': minor
'@czfabrics/zod-grpc': minor
---

**Breaking:** a `protoDefinitionName` set with `setProtoMeta` is kept on every
conversion, instead of being dropped after the first one, which named the message
after its field on the next `zodToProto`, `zodToRuntime` or `RpcClient.new`.
