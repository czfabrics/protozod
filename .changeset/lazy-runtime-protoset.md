---
'@czfabrics/zod-grpc': minor
---

`zodToRuntime` builds `protoset` and `reflection` the first time they are read, and
`RpcServer` builds its reflection service on the first reflection call, from a protoset
holding each imported file once: a server or a client no longer pays for them at
startup. `mergeProtosets` merges `FileDescriptorSet`s, keeping each file once, and
`getFileDescriptorName` reads the name of an encoded file descriptor.
