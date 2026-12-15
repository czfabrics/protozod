---
'@czfabrics/zod-to-proto': minor
---

**Breaking:** each enum is written as `message X { enum Value { ... } }` and referenced as
`X.Value`, so two enums sharing a value name no longer make protoc reject the file. Value
names, JSON and the wire format are unchanged, but generated code renames the type
(`X_Value` with ts-proto and protoc-gen-go) and `buf breaking` reports the top-level enum
as deleted.
