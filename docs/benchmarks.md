# Benchmarks

`benchmarks/run.ts` compares the two ways of serving Zod schemas over gRPC that
the published versions offer, the `zod-grpc` of this checkout, and a plain JSON
HTTP app with no gRPC, on the same dummy service.

## Variants

| Variant  | Build                                                                                           | Runtime                                                                                                                                       |
| -------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `v0.2.0` | `zodToProto` writes `.proto` files, `protoc` builds the protoset, ts-proto generates the codecs | `nice-grpc` with the generated `ShopServiceDefinition`s, server reflection from the protoset                                                  |
| `v0.3.0` | nothing beyond typecheck and bundle                                                             | `RpcServer` from `zod-grpc`: `zodToRuntime` builds `protobufjs` codecs at startup, and every request and response is parsed by its Zod schema |
| `local`  | nothing beyond typecheck and bundle; `packages/` is built once before, untimed                  | the `v0.3.0` server built by `createRpcServer()`, with the workspace's `zod-grpc`, `zod-to-proto` and Zod                                     |
| `hono`   | nothing beyond typecheck and bundle                                                             | Hono on `@hono/node-server`, HTTP/1.1: `zValidator` parses the JSON request, the response is parsed by its Zod schema before `c.json`         |

`v0.2.0` reproduces a production service built on 0.2.0: the same ts-proto
options (`codegen.sh`), the same `zodToProto` settings (`prepare-proto.ts`:
`MessageIn`/`MessageOut`, the http annotation, an `Empty` void type) and the
same lookup of the generated definitions. It never validates with Zod: the
handler receives what ts-proto decoded.

`hono` is the baseline without either library: one `POST
/<package>.ShopService/<method>` route per method, a JSON body in and out, and
the same Zod work as `v0.3.0` so that only the library, gRPC and protobuf
differ.

`local` resolves `@czfabrics/*` and Zod from the workspace's `node_modules`:
keep the workspace's Zod on the version the other variants pin, or the
Zod-validate timings differ for that reason alone.

All of them bundle the server with esbuild into one CommonJS file run by `node`,
as a production deploy would.

The report opens with a summary, labelled with the commit and `-dirty` when
`packages/` holds uncommitted changes: **encoding** adds the server's decode
and encode micro-benchmarks, without Zod; **transport** is the server CPU per
request of the 64-user load run minus the `server pipeline` micro-benchmark,
which leaves what the server spends outside the codec and the handler.

The report gives each variant's ratio to the first of `--variants`: put `hono`
first to read the cost of each version against no library.

`--codecs` adds codec-only entries to the micro-benchmarks, with no server:
`pbf` and `protobuf-es`, both generated from `codecs/shop.proto`. That file
copies the messages `v0.2.0` generates, with camelCase field names so `pbf`
reads the handlers' objects as they are, and `int32` for `int64`, which keeps
`protobuf-es` off `bigint` and encodes the same small values to the same bytes.
Both produce exactly the bytes `v0.2.0` does. The order status is mapped to its
number before encoding, since neither has string enums.

## The dummy service

`dummy/` holds what every variant shares: the Zod schemas of `ShopService`, its
handlers and the request fixtures.

| Method         | Request                        | Response            |
| -------------- | ------------------------------ | ------------------- |
| `GetProduct`   | an id, 6 B                     | one product, 172 B  |
| `ListProducts` | a page, 4 B                    | 100 products, 17 kB |
| `CreateOrder`  | 10 items and an address, 164 B | the order, 214 B    |

The handlers only read a precomputed catalog, so the library dominates the
cost. The schemas avoid two 0.2.0 bugs: a schema shared by two rpc functions
yields an undefined message name, and enums sharing a value name collide in
the package scope. Products are therefore built by a factory, and the
currency is a string.

`--copies` registers that many copies of the service, each in its own package
(`services.shop<n>.v1`, a route prefix for `hono`), to show how build and startup grow with the number of
services. Load and micro-benchmarks always use one copy.

## Phases

**install**: packages and disk size of each variant's `node_modules`. The
`v0.2.0` one includes ts-proto, a build-time tool.

**build**: each step in a fresh process, wall time, median of `--build-runs`.
Also the generated code and the size of the server bundle, raw and gzipped.

**startup**: the server is forked `--startup-runs` times. The wall time runs
from the fork to the server reporting it listens, and the server splits it:

- node bootstrap and bundle parse, up to the first line of the bundle
- bundle evaluation, every module initialised
- services setup: building the definitions and adding them, which is where
  `zodToRuntime` runs for `v0.3.0`, and registering the routes for `hono`
- listen

Memory is read once listening. The first and second request to each method
follow: the first pays for lazy work such as the `protobufjs` code generation.

**micro**: each codec operation of a method in a tight loop in one process,
median time of 5 samples. `server pipeline` chains everything a server does
for one call besides the network: decode, validate, handler, validate, encode.

**load**: a fresh server per run, and a load generator in another process
whose worker threads run closed-loop virtual users: each sends a request,
waits for the answer, then sends the next one, optionally after a think time.
Requests are encoded once and sent as raw bytes through `@grpc/grpc-js` over
`--connections` HTTP/2 connections, so the client costs the same for both gRPC
variants and only the server differs. `hono` gets the same bytes as JSON
through `node:http` with a keep-alive agent: HTTP/1.1 carries one request per
socket at a time, so every in-flight user holds its own socket and
`--connections` does not apply. Measures cover the window after `--warmup`.

The server and the load generator share the machine's cores. When the client
CPU nears `--workers` × 100 %, the client capped the throughput, and
`requests per server CPU-second` is the fair comparison. The think-time run
holds the request rate equal for every variant and compares latency and CPU
at that rate instead.

## Where transport time goes

Profiled on the `local` server at `03aa733` (Apple M1), GetProduct costs about
37 µs of server CPU per call, against 18 µs for `hono`:

| Share    | Where                                                                  |
| -------- | ---------------------------------------------------------------------- |
| ~26 µs   | `@grpc/grpc-js` on `node:http2`: the floor of a bare gRPC call on Node |
| ~6 µs    | `nice-grpc`: call context, metadata conversion, async-generator loop   |
| 1–2.5 µs | grpc-js channelz: per-call trackers, off through `createRpcServer`     |
| ~1.5 µs  | `zod-grpc`: codec and validation, all of it required work              |

ListProducts pays about 20 µs more inside grpc-js and `node:http2` for its
17 kB response: the client's default 64 KiB HTTP/2 receive window stalls the
server on WINDOW_UPDATE frames. Raising it on the client
(`'grpc-node.flow_control_window': 16777216`) saved 11 µs per call in a scratch
run. The server cannot raise it, and the load generator keeps the default.

## Rejected: serving unary calls without `nice-grpc`

An `RpcGrpcServer` was built and measured: a drop-in for `nice-grpc`'s
`createServer` that served unary calls on `@grpc/grpc-js` directly, built the
call context lazily and validated inside the handler. Transport per call, same
run conditions:

| Method       | `nice-grpc` (`03aa733`) | `RpcGrpcServer` | `hono`  |
| ------------ | ----------------------: | --------------: | ------: |
| GetProduct   | 36.8 µs                 | 31.6 µs         | 17.9 µs |
| ListProducts | 51.6 µs                 | 44.9 µs         | 27.6 µs |
| CreateOrder  | 38.6 µs                 | 33.3 µs         | 21.4 µs |

It was discarded for what it costs:

- It deep-imports `nice-grpc` internals that its type declarations leave out
  (streaming handler factories, `createErrorStatusObject`, metadata
  conversion): any `nice-grpc` release may move them.
- A unary handler's context exposes its members as getters, so spreading it
  copies none of them, unlike `nice-grpc`'s.
- The implementation runs synchronously in grpc-js's handler instead of one
  microtask later.
- It closes only a third of the gap: the grpc-js and `node:http2` floor stays.
