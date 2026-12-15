---
'@czfabrics/zod-to-proto': minor
---

**Breaking:** `required` is only written on fields with presence. A scalar or enum field
without `optional` loses it, so protovalidate accepts `""`, `0`, `false` and the first enum
value again, and so does a repeated or map field, so it accepts an empty list or map. Both
now match what the Zod schema accepts.
