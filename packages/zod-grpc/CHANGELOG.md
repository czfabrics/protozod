# @czfabrics/zod-grpc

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
