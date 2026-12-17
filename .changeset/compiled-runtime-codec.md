---
'@czfabrics/zod-grpc': patch
---

Each runtime message compiles its encoder and decoder into a function of its own, with
every field's key, tag and conversion written in: encoding a message is up to twice as
fast and decoding a nested one about a third faster, with the same bytes and the same
values.
