---
'@czfabrics/zod-grpc': minor
---

**Breaking:** a decoded map entry keyed `__proto__` is kept as an entry of the map
instead of replacing the map's prototype.
