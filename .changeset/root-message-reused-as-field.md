---
'@czfabrics/zod-to-proto': minor
'@czfabrics/zod-grpc': minor
---

**Breaking:** a schema used both as an rpc's input or output and as a field keeps the
rpc message's name everywhere, instead of being renamed by the field, which left the
rpc referencing an undefined type.
