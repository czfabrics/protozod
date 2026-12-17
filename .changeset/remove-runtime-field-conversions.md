---
'@czfabrics/zod-grpc': minor
---

**Breaking:** the field conversions the runtime codec replaced are removed:
`Proto3RuntimeFieldResolver.resolveProtoField`, `resolveJsField` and `isOmittedDefault`,
`Proto3RuntimeDynamicSizeFieldResolver.resolveProtoField` and `resolveJsField`,
`Proto3RuntimeScalarFieldResolver.isOmittedDefault`, and `makeNotDynamicSizeError`.
