# @czfabrics/zod-to-proto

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
