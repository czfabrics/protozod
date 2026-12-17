---
'@czfabrics/zod-grpc': patch
---

`zodToRuntime` prepares every message codec up front, so the first call to a method
costs about as much as the next ones.
