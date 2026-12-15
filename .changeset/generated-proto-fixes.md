---
'@czfabrics/zod-to-proto': patch
---

Fix the generated `.proto`:

- A oneof member no longer gets `required`, which no message holding it could pass; the
  oneof keeps its own.
- An optional repeated field or map gets no extra label.
- `deprecated` is written as the built-in option.
- A oneof's own extension imports are collected.
- String option values are escaped.
- A packable repeated field carrying an option is marked `packed = true`.
