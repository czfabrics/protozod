---
'@czfabrics/zod-grpc': minor
---

`zodToRuntime` builds `protoset` and `reflection` the first time they are read, so a
client no longer pays for them; both are read-only getters, typed `readonly`. `RpcServer`
builds its reflection service when it loads its services, so a protoset error still
fails at startup.
