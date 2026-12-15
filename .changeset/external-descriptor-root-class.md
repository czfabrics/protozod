---
'@czfabrics/zod-grpc': minor
---

**Breaking:** `getExternalDescriptorRoot` is replaced by the
`Proto3ProtosetExternalDescriptorRoot` class, whose `get()` decodes the vendored
descriptor set on its first call and returns the same set afterwards. Create one
instance and reuse it: `new Proto3ProtosetExternalDescriptorRoot().get()`.
