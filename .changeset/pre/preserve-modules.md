---
'@czfabrics/zod-to-proto': patch
'@czfabrics/zod-grpc': patch
---

Publish one ESM and one CJS file per source module instead of a single bundle, and mark
both packages free of side effects, so a bundler keeps only the modules an app imports.
