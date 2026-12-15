---
'@czfabrics/zod-to-proto': minor
'@czfabrics/zod-grpc': minor
---

**Breaking:** a message shared by functions or services with different type prefixes
takes only the prefix they have in common, instead of one name per function for a single
definition, which left the `.proto` referencing undefined types. An `RpcContract`
reusing a schema across its functions now produces a valid `.proto` and runtime.
