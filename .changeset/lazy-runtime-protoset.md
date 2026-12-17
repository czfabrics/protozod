---
'@czfabrics/zod-grpc': minor
---

`zodToRuntime` builds `protoset` and `reflection` the first time they are read, so a
client no longer pays for them; both are read-only getters, typed `readonly`. `RpcServer`
builds its reflection service when it loads its services, from a single protoset holding
each imported file once, so a protoset error still fails at startup. `mergeProtosets`
merges `FileDescriptorSet`s, keeping each file once.
