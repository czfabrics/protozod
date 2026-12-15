---
'@czfabrics/zod-to-proto': minor
---

Emit `buf.validate.field` rules for the Zod checks with a direct equivalent: number
`gt`/`gte`/`lt`/`lte`, string `const`/`in`/`prefix`/`suffix`/`contains` and the `ipv4`,
`ipv6`, cidr, `hostname`, `uuid` and `ulid` formats, enum `defined_only`, repeated
`min_items`/`max_items`/`unique`/`items` and map `keys`/`values`, through the new
`ZodValidateRulesFieldConversionTransformer`. Every enum field now carries
`defined_only`, so files with an enum import `buf/validate/validate.proto`.
