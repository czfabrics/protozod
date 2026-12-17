---
'@czfabrics/zod-grpc': minor
---

**Breaking:** `zodToRuntime`, and so `RpcServer.loadServices()`, rejects a package whose
name runs into a service, message or enum of another package it is given, such as
`shop.UserService.v1` beside a service `UserService` in `shop`. All packages now share
one protobufjs root, where such a package would nest inside that symbol; protoc rejects
the same layout.
