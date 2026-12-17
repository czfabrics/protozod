# @czfabrics/zod-to-proto

## 0.3.0-beta.2

### Minor Changes

- f3be7dc: `zod` is accepted from 4.1.0 instead of 4.3.5.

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

## 0.3.0-beta.0

### Minor Changes

- 4c2884f: Emit `buf.validate.field` rules for the Zod checks with a direct equivalent: number
  `gt`/`gte`/`lt`/`lte`, string `const`/`in`/`prefix`/`suffix`/`contains` and the `ipv4`,
  `ipv6`, cidr, `hostname`, `uuid` and `ulid` formats, enum `defined_only`, repeated
  `min_items`/`max_items`/`unique`/`items` and map `keys`/`values`, through the new
  `ZodValidateRulesFieldConversionTransformer`. Every enum field now carries
  `defined_only`, so files with an enum import `buf/validate/validate.proto`.
- 4c2884f: **Breaking:** reject the schemas that produced an invalid or ambiguous `.proto`, instead
  of writing it: a map or repeated oneof member, a floating point map key, a repeated field
  nested in another, a key whose JSON name differs from it or that does not survive the
  snake_case/camelCase round trip, and two schemas converting to the same type name. The
  element of a `z.set` is checked at compile time.
- 4c2884f: **Breaking:** `ZodRequiredFieldConversionTransformer` is renamed
  `ZodRequiredPresenceFieldConversionTransformer`, since it now only marks fields that track
  presence.
- 93ead74: **Breaking:** `required` is only written on fields with presence. A scalar or enum field
  without `optional` loses it, so protovalidate accepts `""`, `0`, `false` and the first enum
  value again, and so does a repeated or map field, so it accepts an empty list or map. Both
  now match what the Zod schema accepts.
- 4c2884f: **Breaking:** each enum is written as `message X { enum Value { ... } }` and referenced as
  `X.Value`, so two enums sharing a value name no longer make protoc reject the file. Value
  names, JSON and the wire format are unchanged, but generated code renames the type
  (`X_Value` with ts-proto and protoc-gen-go) and `buf breaking` reports the top-level enum
  as deleted.

### Patch Changes

- 4c2884f: Fix the generated `.proto`:

    - A oneof member no longer gets `required`, which no message holding it could pass; the
      oneof keeps its own.
    - An optional repeated field or map gets no extra label.
    - `deprecated` is written as the built-in option.
    - A oneof's own extension imports are collected.
    - String option values are escaped.
    - A packable repeated field carrying an option is marked `packed = true`.

- 79b75e7: Publish one ESM and one CJS file per source module instead of a single bundle, and mark
  both packages free of side effects, so a bundler keeps only the modules an app imports.

## 0.2.0

### Minor Changes

- 57f299b: **Breaking:** a pipe or a codec converts to the side its message travels: its input
  schema for an `IN` message, its output schema for an `OUT` one, where it always took the
  input schema before. A function's `out` field written `z.string().pipe(z.coerce.number())`
  becomes a `double` instead of a `string`, and one whose output is unsupported, such as a
  `.transform()` or a pipe or codec to `z.date()`, now throws instead of becoming a `string`.
- beb0e5c: **Breaking:** the conversion carries a `ZodConversionContext` holding the
  `direction`, taken as a new first argument by every Zod converter's constructor, the
  `transform` method of conversion transformers, `isZodSchemaDeprecated`,
  `getZodSchemaComments`, the `is` method of the Zod type guards and the `asserts*`
  helpers. `ZodPassthroughType.pass` and `ZodPassthroughType.getMetaAsDeepAsPossible`
  take the direction first.
- ad4c2df: **Breaking:** a message is declared with its direction instead of as a bare schema:
  `MessageIn.new(schema)` for a function's `in`, `MessageOut.new(schema)` for its `out`,
  and `UnscopedMessage.new(direction, schema)` for an unscoped message. Their `safeNew`
  methods replace `safeZodMessage` and check the schema of that direction at compile
  time.
- 31e4177: **Breaking:** `CheckZodSchemaCompatibility` and `SomeZodPassthrough` take the
  direction as their first type parameter, so a codec is checked on the side its message
  travels.
- be89051: **Breaking:** the passthrough types split by direction:
  `ExtractZodPassthroughInner` becomes `ExtractZodPassthroughInInner` and
  `ExtractZodPassthroughOutInner`, `ZodCategoryPassthrough` becomes
  `ZodCategoryPassthroughIn` and `ZodCategoryPassthroughOut`, and the `ZodPassthroughType`
  type, `ZodPassthroughTypeTuple`, `ZodPassthroughTypeValue` and `ZodPassthroughType.is`
  give way to their `ZodPassthroughInType` and `ZodPassthroughOutType` counterparts.

### Patch Changes

- 000f7a4: A malformed union throws a clearer error.

## 0.1.0

### Minor Changes

- 43fd5d5: First stable release: convert Zod schemas into proto3 files with `zodToProto`.

    - Messages, enums, maps and repeated fields from Zod objects, enums, records, arrays
      and sets, oneofs from `pz.oneOfUnion()`, and services and functions declared in
      TypeScript.
    - An unsupported Zod type is caught at compile time by wrapping its schema in
      `safeZodMessage`, or with `CheckZodSchemaCompatibility`; otherwise the conversion
      throws.
    - gRPC gateway annotations, type prefixes, `deprecated`, protovalidate `required`
      and custom extensions.
    - Zod conversion transformers to change the Proto3 definition after conversion,
      and custom imported types.
