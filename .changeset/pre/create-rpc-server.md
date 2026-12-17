---
'@czfabrics/zod-grpc': minor
---

`createRpcServer(options)` builds the `nice-grpc` server for `RpcServer` with grpc-js
channelz off, saving its per-call bookkeeping; `{ 'grpc.enable_channelz': 1 }` keeps it.
`NestRpcTransport` uses it when no `server` is given, so its default server no longer
collects channelz data.
