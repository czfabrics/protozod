---
'@czfabrics/zod-grpc': minor
---

`zodToRuntime` takes a list of files, one per package, and returns one runtime for all of
them: every service, one validation middleware, one protoset holding each imported file once
and one reflection listing every service. An `RpcServer` decodes the vendored descriptor set
once for all its packages, instead of once per package. `getZodValidationMiddleware`,
`Proto3RuntimeResolver.resolveType` and `Proto3RuntimeRootResolver.resolveType` take a
list of files too.
