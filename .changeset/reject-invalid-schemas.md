---
'@czfabrics/zod-to-proto': minor
---

**Breaking:** reject the schemas that produced an invalid or ambiguous `.proto`, instead
of writing it: a map or repeated oneof member, a floating point map key, a repeated field
nested in another, a key whose JSON name differs from it or that does not survive the
snake_case/camelCase round trip, and two schemas converting to the same type name. The
element of a `z.set` is checked at compile time, and a malformed union throws a clearer
error.
