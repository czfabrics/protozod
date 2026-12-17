# Performance log

Each entry is one `benchmarks/run.ts` run on an Apple M1, with
`--only micro,load --users 64 --scenarios GetProduct,ListProducts,CreateOrder --sim-users 0`.
`local` is the `zod-grpc` of the commit the entry names.

## `c40fdcc` — baseline

- **Encoding** (server side: decode request + encode response, without Zod)

| Method       | v0.2.0    | v0.3.0    | local    | hono         | pbf         | protobuf-es |
| ------------ | --------: | --------: | -------: | -----------: | ----------: | ----------: |
| GetProduct   | 3.18 µs   | 5.33 µs   | 1.06 µs  | **0.92 µs**  | 1.36 µs     | 1.33 µs     |
| ListProducts | 276.3 µs  | 430.0 µs  | 85.8 µs  | **40.3 µs**  | 53.1 µs     | 69.8 µs     |
| CreateOrder  | 10.9 µs   | 39.6 µs   | 5.26 µs  | 3.22 µs      | **2.56 µs** | 5.31 µs     |

- **Transport** (server CPU per request at 64 users, minus the server pipeline)

| Method       | v0.2.0 (nice-grpc + grpc-js) | v0.3.0 (nice-grpc + grpc-js) | local (nice-grpc + grpc-js) | hono (node:http) | pbf | protobuf-es |
| ------------ | ---------------------------: | ---------------------------: | --------------------------: | ---------------: | --: | ----------: |
| GetProduct   | 37.1 µs                      | 37.9 µs                      | 36.8 µs                     | **18.2 µs**      | —   | —           |
| ListProducts | 154.0 µs                     | 116.9 µs                     | 62.3 µs                     | **28.1 µs**      | —   | —           |
| CreateOrder  | 41.3 µs                      | 44.1 µs                      | 39.4 µs                     | **22.3 µs**      | —   | —           |

## `0572619` — direct buffer writer, compiled codecs, short 64-bit varints

Commits `8474551`, `2275373`, `0572619`.

- **Encoding** (server side: decode request + encode response, without Zod)

| Method       | v0.2.0    | v0.3.0    | local        | hono     | pbf      | protobuf-es |
| ------------ | --------: | --------: | -----------: | -------: | -------: | ----------: |
| GetProduct   | 3.10 µs   | 5.61 µs   | **0.62 µs**  | 0.92 µs  | 1.39 µs  | 1.36 µs     |
| ListProducts | 279.1 µs  | 454.2 µs  | **40.0 µs**  | 40.9 µs  | 54.2 µs  | 71.1 µs     |
| CreateOrder  | 11.0 µs   | 40.3 µs   | **2.33 µs**  | 3.26 µs  | 2.68 µs  | 5.41 µs     |

- **Transport** (server CPU per request at 64 users, minus the server pipeline)

| Method       | v0.2.0 (nice-grpc + grpc-js) | v0.3.0 (nice-grpc + grpc-js) | local (nice-grpc + grpc-js) | hono (node:http) | pbf | protobuf-es |
| ------------ | ---------------------------: | ---------------------------: | --------------------------: | ---------------: | --: | ----------: |
| GetProduct   | 38.1 µs                      | 37.9 µs                      | 37.5 µs                     | **17.7 µs**      | —   | —           |
| ListProducts | 153.7 µs                     | 98.2 µs                      | 52.6 µs                     | **27.6 µs**      | —   | —           |
| CreateOrder  | 42.2 µs                      | 44.8 µs                      | 39.5 µs                     | **22.4 µs**      | —   | —           |

## `03aa733` — Zod 4.6.7 in the workspace

`local` now validates with the same Zod as `v0.3.0` and `hono`. Full server
pipeline (decode → validate → handler → validate → encode): GetProduct 0.83 µs
(hono 1.10 µs), ListProducts 54.7 µs (hono 55.4 µs), CreateOrder 3.99 µs
(hono 4.77 µs).

- **Encoding** (server side: decode request + encode response, without Zod)

| Method       | v0.2.0    | v0.3.0    | local        | hono     | pbf      | protobuf-es |
| ------------ | --------: | --------: | -----------: | -------: | -------: | ----------: |
| GetProduct   | 3.10 µs   | 5.43 µs   | **0.62 µs**  | 0.91 µs  | 1.38 µs  | 1.37 µs     |
| ListProducts | 277.5 µs  | 439.2 µs  | **39.7 µs**  | 40.9 µs  | 53.9 µs  | 71.0 µs     |
| CreateOrder  | 11.0 µs   | 40.6 µs   | **2.34 µs**  | 3.26 µs  | 2.61 µs  | 5.42 µs     |

- **Transport** (server CPU per request at 64 users, minus the server pipeline)

| Method       | v0.2.0 (nice-grpc + grpc-js) | v0.3.0 (nice-grpc + grpc-js) | local (nice-grpc + grpc-js) | hono (node:http) | pbf | protobuf-es |
| ------------ | ---------------------------: | ---------------------------: | --------------------------: | ---------------: | --: | ----------: |
| GetProduct   | 37.4 µs                      | 38.8 µs                      | 36.8 µs                     | **17.8 µs**      | —   | —           |
| ListProducts | 158.3 µs                     | 109.1 µs                     | 51.6 µs                     | **28.1 µs**      | —   | —           |
| CreateOrder  | 41.7 µs                      | 43.8 µs                      | 38.6 µs                     | **22.2 µs**      | —   | —           |

## `03aa733-dirty` — `RpcGrpcServer`, nice-grpc bypassed for unary calls (discarded)

Discarded, never committed: why is in `docs/benchmarks.md`. Unary calls were
served on `@grpc/grpc-js` directly with a lazy call context and validation inside
the handler; `local/src/server.ts` used `new RpcServer(new RpcGrpcServer())`.

- **Encoding** (server side: decode request + encode response, without Zod)

| Method       | v0.2.0    | v0.3.0    | local        | hono     | pbf      | protobuf-es |
| ------------ | --------: | --------: | -----------: | -------: | -------: | ----------: |
| GetProduct   | 3.13 µs   | 5.36 µs   | **0.61 µs**  | 0.91 µs  | 1.38 µs  | 1.36 µs     |
| ListProducts | 280.3 µs  | 435.7 µs  | **40.4 µs**  | 40.8 µs  | 54.1 µs  | 71.3 µs     |
| CreateOrder  | 11.0 µs   | 40.3 µs   | **2.35 µs**  | 3.23 µs  | 2.62 µs  | 5.43 µs     |

- **Transport** (server CPU per request at 64 users, minus the server pipeline)

| Method       | v0.2.0 (nice-grpc + grpc-js) | v0.3.0 (nice-grpc + grpc-js) | local (RpcGrpcServer + grpc-js) | hono (node:http) | pbf | protobuf-es |
| ------------ | ---------------------------: | ---------------------------: | ------------------------------: | ---------------: | --: | ----------: |
| GetProduct   | 37.5 µs                      | 38.8 µs                      | 31.6 µs                         | **17.9 µs**      | —   | —           |
| ListProducts | 153.7 µs                     | 119.3 µs                     | 44.9 µs                         | **27.6 µs**      | —   | —           |
| CreateOrder  | 42.2 µs                      | 44.0 µs                      | 33.3 µs                         | **21.4 µs**      | —   | —           |

## `8cc9e15` — `createRpcServer`, grpc-js channelz off

`local/src/server.ts` builds its server with `createRpcServer()` instead of
`nice-grpc`'s `createServer()`. Against `03aa733`: −1.7, −1.3 and −1.1 µs of
transport per call, within run-to-run noise (about ±2 µs) but on all three
methods.

- **Encoding** (server side: decode request + encode response, without Zod)

| Method       | v0.2.0    | v0.3.0    | local        | hono     | pbf      | protobuf-es |
| ------------ | --------: | --------: | -----------: | -------: | -------: | ----------: |
| GetProduct   | 3.12 µs   | 5.40 µs   | **0.61 µs**  | 0.93 µs  | 1.41 µs  | 1.36 µs     |
| ListProducts | 277.4 µs  | 434.2 µs  | **40.0 µs**  | 40.8 µs  | 55.4 µs  | 71.6 µs     |
| CreateOrder  | 10.9 µs   | 40.4 µs   | **2.34 µs**  | 3.21 µs  | 2.65 µs  | 5.48 µs     |

- **Transport** (server CPU per request at 64 users, minus the server pipeline)

| Method       | v0.2.0 (nice-grpc + grpc-js) | v0.3.0 (nice-grpc + grpc-js) | local (nice-grpc + grpc-js, no channelz) | hono (node:http) | pbf | protobuf-es |
| ------------ | ---------------------------: | ---------------------------: | ---------------------------------------: | ---------------: | --: | ----------: |
| GetProduct   | 39.0 µs                      | 39.6 µs                      | 35.1 µs                                  | **18.0 µs**      | —   | —           |
| ListProducts | 169.6 µs                     | 125.2 µs                     | 50.3 µs                                  | **27.8 µs**      | —   | —           |
| CreateOrder  | 42.1 µs                      | 44.3 µs                      | 37.5 µs                                  | **22.4 µs**      | —   | —           |
