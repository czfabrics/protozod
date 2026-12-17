---
'@czfabrics/zod-grpc': minor
---

**Breaking:** `zodToRuntime` builds `protoset` and `reflection` the first time they are
read, so a client no longer pays for them. Both are read-only getters, typed `readonly`:
neither one can be assigned anymore. `RpcServer` builds its reflection service when it
loads its services, so a protoset error still fails at startup.
