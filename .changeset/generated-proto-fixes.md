---
'@czfabrics/zod-to-proto': patch
---

Fix the generated `.proto`:

- `required` is only written on fields with presence, never on a repeated, a map or a
  oneof member.
- An optional repeated field or map gets no extra label.
- A packable repeated field carrying an option is marked `packed = true`.
- String option values are escaped.
- `deprecated` is written as the built-in option.
- A oneof's own extension imports are collected.
- A message reached through several fields is written once.
