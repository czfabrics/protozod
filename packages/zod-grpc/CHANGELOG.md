# @czfabrics/zod-grpc

## 0.3.0-beta.1

### Minor Changes

- 32888c0: **Breaking:** a `protoDefinitionName` set with `setProtoMeta` is kept on every
  conversion, instead of being dropped after the first one, which named the message
  after its field on the next `zodToProto`, `zodToRuntime` or `RpcClient.new`.
- c567733: **Breaking:** a schema used both as an rpc's input or output and as a field keeps the
  rpc message's name everywhere, instead of being renamed by the field, which left the
  rpc referencing an undefined type.
- c0741a5: **Breaking:** a message shared by functions or services with different type prefixes
  takes only the prefix they have in common, instead of one name per function for a single
  definition, which left the `.proto` referencing undefined types. An `RpcContract`
  reusing a schema across its functions now produces a valid `.proto` and runtime.
- 477d601: Add `@czfabrics/zod-grpc/effect`, serving and calling an `RpcContract` with Effect v4
  (`EffectRpcService`, `EffectRpcServer.layer`, `EffectRpcClient`, `EffectRpcStatusError`).
  It is optional: `effect` is an optional peer dependency.
- eb79d25: Add `@czfabrics/zod-grpc/nestjs`, serving an `RpcContract` as a NestJS 12 microservice
  through `NestRpcTransport` and `@NestRpcMethod`, with `NestRpcClientModule` to inject an
  `RpcClient`. It is optional: `@nestjs/*`, `reflect-metadata` and `rxjs` are optional peer
  dependencies.

### Patch Changes

- Updated dependencies [32888c0]
- Updated dependencies [c567733]
- Updated dependencies [c0741a5]
    - @czfabrics/zod-to-proto@0.3.0-beta.1

## 0.3.0-beta.0

### Minor Changes

- 4c2884f: Add `@czfabrics/zod-grpc`, to serve and call gRPC services straight from the Zod schemas of
  a `@czfabrics/zod-to-proto` definition, without a `.proto` file or generated code:

    - `zodToRuntime` resolves a definition into a `protobufjs` root and one `@grpc/grpc-js`
      service definition per service, with codecs using the JS shapes of the schemas
      (camelCase keys, enum names, `{ $case, value }` oneofs, `bigint` for `z.int64()`, a
      `Set` for `z.set`), byte-identical on the wire to the generated `.proto`.
    - `validation`, a `nice-grpc` middleware parsing every request and response with its
      schema, and `reflection`, serving the `protoset` so tools like `grpcurl` work.
    - `RpcService` and `RpcServer` declare and serve services, with typed middlewares;
      `RpcContract` and `RpcClient` call them from a contract shared by both sides.
    - The `absentValueStrategy` setting picks the value an absent field decodes to.

### Patch Changes

- 79b75e7: Publish one ESM and one CJS file per source module instead of a single bundle, and mark
  both packages free of side effects, so a bundler keeps only the modules an app imports.
- Updated dependencies [4c2884f]
- Updated dependencies [79b75e7]
- Updated dependencies [4c2884f]
- Updated dependencies [4c2884f]
- Updated dependencies [4c2884f]
- Updated dependencies [93ead74]
- Updated dependencies [4c2884f]
    - @czfabrics/zod-to-proto@0.3.0-beta.0
