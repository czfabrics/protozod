---
'@czfabrics/zod-grpc': patch
---

`RpcServer.loadServices()` can be called again after it throws: it is marked as loaded
only once the runtime and its reflection are built, so a failed load no longer refuses
the retry or further `addService()` calls.
