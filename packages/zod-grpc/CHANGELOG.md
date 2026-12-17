# @czfabrics/zod-grpc

## 0.3.0-beta.2

### Minor Changes

- 8cc9e15: `createRpcServer(options)` builds the `nice-grpc` server for `RpcServer` with grpc-js
  channelz off, saving its per-call bookkeeping; `{ 'grpc.enable_channelz': 1 }` keeps it.
  `NestRpcTransport` uses it when no `server` is given, so its default server no longer
  collects channelz data.
- d455f10: **Breaking:** a map entry whose value is left off the wire decodes to the value's typed
  default: an empty `Uint8Array` for `bytes`, instead of protobufjs's shared frozen `[]`,
  `0n` for a `bigint` 64-bit value, instead of the number `0`, and an empty message for a
  message value, instead of `null`.
- c7259a3: **Breaking:** a decoded map entry keyed `__proto__` is kept as an entry of the map
  instead of replacing the map's prototype.
- 8474551: The gRPC serializers write a message straight into one reused buffer instead of
  queuing every field in protobufjs's writer first: encoding a request or a response is
  up to a third faster, with the same bytes. That writer is exported as
  `Proto3RuntimeBufferWriter`, a `protobuf.Writer` whose `finish()` returns a copy of
  what was written.
- 21e9d4f: **Breaking:** a map with `bool` keys encodes the key `false` as false. It was encoded as
  true, so `{ true: 'a', false: 'b' }` came back as `{ true: 'b' }`.
- 354e69e: `getFileDescriptorName` reads the name of an encoded file descriptor.
- d81f4d2: `mergeProtosets` merges `FileDescriptorSet`s, keeping each file once.
- 6ff2f2f: `Proto3RuntimeMessageCodec` is exported: it encodes and decodes one runtime message
  type straight between the wire and the JS shape.
- 74698b3: **Breaking:** `getExternalDescriptorRoot` is replaced by the
  `Proto3ProtosetExternalDescriptorRoot` class, whose `get()` decodes the vendored
  descriptor set on its first call and returns the same set afterwards. Create one
  instance and reuse it: `new Proto3ProtosetExternalDescriptorRoot().get()`.
- 05939b6: **Breaking:** `zodToRuntime` builds `protoset` and `reflection` the first time they are
  read, so a client no longer pays for them. Both are read-only getters, typed `readonly`:
  neither one can be assigned anymore. `RpcServer` builds its reflection service when it
  loads its services, so a protoset error still fails at startup.
- b122510: **Breaking:** `zodToRuntime`, and so `RpcServer.loadServices()`, rejects a package whose
  name runs into a service, message or enum of another package it is given, such as
  `shop.UserService.v1` beside a service `UserService` in `shop`. All packages now share
  one protobufjs root, where such a package would nest inside that symbol; protoc rejects
  the same layout.
- b69cbf9: **Breaking:** the field conversions the runtime codec replaced are removed:
  `Proto3RuntimeFieldResolver.resolveProtoField`, `resolveJsField` and `isOmittedDefault`,
  `Proto3RuntimeDynamicSizeFieldResolver.resolveProtoField` and `resolveJsField`,
  `Proto3RuntimeScalarFieldResolver.isOmittedDefault`, and `makeNotDynamicSizeError`.
- f3be7dc: `zod` is accepted from 4.1.0 instead of 4.3.5.
- c40fdcc: `zodToRuntime` also takes a list of files, one per package, and returns one runtime for
  all of them: every service, one validation middleware, one protoset holding each
  imported file once and one reflection listing every service. A package given twice
  throws. An `RpcServer` serves all its packages from one such runtime, decoding the
  vendored descriptor set once instead of once per package.
  `getZodValidationMiddleware`, `Proto3RuntimeResolver.resolveType` and
  `Proto3RuntimeRootResolver.resolveType` also take a list of files.

### Patch Changes

- 2275373: Each runtime message compiles its encoder and decoder into a function of its own, with
  every field's key, tag and conversion written in: encoding a message is up to twice as
  fast and decoding a nested one about a third faster, with the same bytes and the same
  values.
- d2434cb: `zodToRuntime` prepares every message codec up front, so the first call to a method
  costs about as much as the next ones.
- 2c8bd61: `RpcServer.loadServices()` can be called again after it throws: it is marked as loaded
  only once the runtime and its reflection are built, so a failed load no longer refuses
  the retry or further `addService()` calls.
- 0572619: A 64-bit integer field decoded as a number reads a small value straight off the wire
  instead of building a `Long` first: messages full of `z.int()` fields decode up to a
  fifth faster, with the same values and the same errors.
- 8d741d6: The runtime codecs read and write the wire in a single pass straight to and from the
  JS shape, with every field's name and conversion worked out once per message instead
  of on every call: encoding and decoding are several times faster, with the same bytes
  and the same values.
- f797dac: A runtime message no longer has protobufjs generate the codecs it replaces, which made
  the first call to a method several times slower than the next ones. `verify`,
  `fromObject` and `toObject` still work, and generate theirs on first use.
- Updated dependencies [f3be7dc]
    - @czfabrics/zod-to-proto@0.3.0-beta.2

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
