---
'@czfabrics/zod-grpc': minor
---

Add `@czfabrics/zod-grpc/nestjs`, serving an `RpcContract` as a NestJS 12 microservice
through `NestRpcTransport` and `@NestRpcMethod`, with `NestRpcClientModule` to inject an
`RpcClient`. It is optional: `@nestjs/*`, `reflect-metadata` and `rxjs` are optional peer
dependencies.
