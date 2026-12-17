---
'@czfabrics/zod-grpc': minor
---

`zodToRuntime` also takes a list of files, one per package, and returns one runtime for
all of them: every service, one validation middleware, one protoset holding each
imported file once and one reflection listing every service. A package given twice
throws. An `RpcServer` serves all its packages from one such runtime, decoding the
vendored descriptor set once instead of once per package.
`getZodValidationMiddleware`, `Proto3RuntimeResolver.resolveType` and
`Proto3RuntimeRootResolver.resolveType` also take a list of files.
