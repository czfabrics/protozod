---
'@czfabrics/zod-grpc': patch
---

The gRPC serializers write a message straight into one reused buffer instead of
queuing every field in protobufjs's writer first: encoding a request or a response is
up to a third faster, with the same bytes.
