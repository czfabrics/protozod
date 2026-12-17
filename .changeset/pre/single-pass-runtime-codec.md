---
'@czfabrics/zod-grpc': patch
---

The runtime codecs read and write the wire in a single pass straight to and from the
JS shape, with every field's name and conversion worked out once per message instead
of on every call: encoding and decoding are several times faster, with the same bytes
and the same values.
