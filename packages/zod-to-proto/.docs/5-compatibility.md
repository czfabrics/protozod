## Compatibility

### Zod

| Zod Type                | Interpreted as                                                     | Notice                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Primitif Types**      |                                                                    |                                                                                                                                                                      |
| `ZodString`             | `string`                                                           |                                                                                                                                                                      |
| `ZodStringFormat`       | `string`                                                           | `ipv4`, `ipv6`, `cidrv4`, `cidrv6`, `hostname`, `uuid`, `guid` and `ulid` become protovalidate rules.<br>Other formats are ignored, but can be handled by a transformer. |
| `ZodLiteral`            | `string`                                                           | String values become `string.const` or `string.in`.<br>Other values are ignored, but can be handled by a transformer.                                                |
| `ZodTemplateLiteral`    | `string`                                                           | Template is ignored, but can be handled by a transformer.                                                                                                            |
| `ZodNumber`             | `double`                                                           |                                                                                                                                                                      |
| `ZodNumberFormat`       | `int32`<br>`float32`<br>`float64`<br>`uint32`                      | The conversion result depends on the format of the `ZodNumberFormat`.<br>(Format `safeint` is interpreted as `int64`)                                                |
| `ZodBigInt`             | `int64`<br>`uint64`                                                | Depends on the format.                                                                                                                                               |
| `ZodBoolean`            | `bool`                                                             |                                                                                                                                                                      |
| ~~`ZodDate`~~           | Not handled                                                        | Use a `ZodCodec` with a `string` input and convert it to a JS `Date` instead.                                                                                        |
| **Structure Types**     |                                                                    |                                                                                                                                                                      |
| `ZodObject`             | `message Some {}`                                                  |                                                                                                                                                                      |
| `ZodEnum`               | `message Some { enum Value {} }`                                   | Wrapped in a message so two enums can share value names; a field references it as `Some.Value`.                                                                      |
| `ZodRecord`             | `map<{key type}, {value type}>`                                    | Not all Zod types are supported due to Proto limitations.<br>Keys can be a string or an integer format such as `z.int32()`, not `z.number()` nor a float.<br>Values can be any types except array or another map.             |
| ~~`ZodMap`~~            | Not handled                                                        | Use `ZodRecord` instead.                                                                                                                                             |
| `ZodArray`              | `repeated {}`                                                      | Not all Zod types are supported due to Proto limitations.<br>Elements can be any types except map, array or set.                                                     |
| `ZodSet`                | `repeated {}`                                                      | Not all Zod types are supported due to Proto limitations.<br>Elements can be any types except map, array or set.                                                     |
| **Other Types**         |                                                                    |                                                                                                                                                                      |
| `ZodOptional`           | `optional {some_type} my_field = 1`                                | Internally uses Zod's `safeParse` to determine if the schema is optional.<br>A map or a repeated field gets no label, protoc refuses a second one.                                                                                          |
| `ZodNonOptional`        | `{some_type} my_field = 1 [(buf.validate.field).required = true];` | Internally uses Zod's `safeParse` to determine if the schema is optional.<br>Only a message field outside a oneof gets it: protovalidate would reject the zero value of a scalar or an enum, an empty map or repeated field, and every unset option of a oneof.                                                                                            |
| `ZodIntersection`       | `message Some {}`                                                  | **Only works with `ZodObject`**<br>Uses the left `ZodObject` to extend the right one.                                                                                |
| `ZodPipe`               |                                                                    | The `ZodPipe` is transparent—it just passes through the input value depending on the direction (`IN` or `OUT`).                                                      |
| `ZodCodec`              |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodTransform`          |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodPrefault`           |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodLazy`               |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodCatch`              |                                                                    | Same as `ZodPipe`.                                                                                                                                                   |
| `ZodReadonly`           |                                                                    | Same as `ZodPipe`.<br>                                                                                                                                               |
| `ZodDefault`            |                                                                    | Same as `ZodPipe`.<br>                                                                                                                                               |
| **Special Types**       |                                                                    |                                                                                                                                                                      |
| `ZodDiscriminatedUnion` | `oneof my_field {}`                                                | **Not all cases are handled; use `pz.oneOfUnion()`.**<br>This method builds a `ZodDiscriminatedUnion` that matches the `ts-proto` feature `oneof=unions-value` type.<br>Values cannot be a map, an array or a set. |
| ~~`ZodUnion`~~          | Not handled                                                        | Use `ZodOneOfUnion` instead.                                                                                                                                         |

**Note:** Other Zod types are not handled.

**Note on packed fields.** A repeated number, bool or enum field that carries an
option, such as a protovalidate rule, also gets `packed = true`: ts-proto would
otherwise write it unpacked. The wire format is the proto3 default either way.

**Note on type names.** A nested `ZodObject` or `ZodEnum` is named after its
parent and its key, singular for an array: `role` and `roles: z.array(...)` both
become `...Role`. Two different schemas that end up with the same name make
`zodToProto` and `zodToRuntime` throw. Name one of them explicitly:

```ts
import { setProtoMeta } from '{{ pkg.name }}'

roles: z.array(
    setProtoMeta(z.enum(['OWNER', 'GUEST']), {
        protoDefinitionName: 'AccessRole',
    })
),
```

### Proto3

| Feature                           | Type                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| File                              | `Proto3File`                                                                                                                                                                                                                                                                                                                           |
| Imports                           | `Proto3ImportedType`                                                                                                                                                                                                                                                                                                                   |
| RPC service                       | `Proto3RpcService`                                                                                                                                                                                                                                                                                                                     |
| RPC function                      | `Proto3RpcFunction`                                                                                                                                                                                                                                                                                                                    |
| Message                           | `Proto3Message`                                                                                                                                                                                                                                                                                                                        |
| Basic field                       | `Proto3MessageField`                                                                                                                                                                                                                                                                                                                   |
| OneOf field                       | `Proto3MessageOneOfField`                                                                                                                                                                                                                                                                                                              |
| Enum                              | `Proto3Enum`                                                                                                                                                                                                                                                                                                                           |
| Enum field                        | `Proto3EnumField`                                                                                                                                                                                                                                                                                                                      |
| Scalar type                       | `Proto3StringType`<br>`Proto3BoolType`<br>`Proto3Int32Type`<br>`Proto3Int64Type`<br>`Proto3UInt32Type`<br>`Proto3UInt64Type`<br>`Proto3SInt32Type`<br>`Proto3SInt64Type`<br>`Proto3Fixed32Type`<br>`Proto3Fixed64Type`<br>`Proto3SFixed32Type`<br>`Proto3SFixed64Type`<br>`Proto3DoubleType`<br>`Proto3FloatType`<br>`Proto3BytesType` |
| Repeated                          | `Proto3RepeatedType`                                                                                                                                                                                                                                                                                                                   |
| Map                               | `Proto3MapType`                                                                                                                                                                                                                                                                                                                        |
| Global option (like `deprecated`) | `Proto3GlobalType`                                                                                                                                                                                                                                                                                                                     |

### Protovalidate

| Annotation           | Type                            | Notice                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `buf.validate.field` | `Proto3ValidateFieldAnnotation` | Emitted from the Zod checks: `required`; number `gt`, `gte`, `lt`, `lte`; string `const`, `in`, `prefix`, `suffix`, `contains`, `ipv4`, `ipv6`, `ipv4_with_prefixlen`, `ipv6_with_prefixlen`, `hostname`, `uuid`, `ulid`; enum `defined_only`; repeated `min_items`, `max_items`, `unique` (sets), `items`; map `keys`, `values`.<br>An optional array or set never gets `min_items`. |
| `buf.validate.oneof` | `Proto3ValidateFieldAnnotation` | Only the `required` parameter is handled.                                                                                                                                                                                                                                                                                                                                             |

### Google

| Annotation/Type         | Type                   |
| ----------------------- | ---------------------- |
| `google.api.http`       | `Proto3HttpAnnotation` |
| `google.protobuf.Empty` | `Proto3Empty`          |

### Runtime

`zodToRuntime` converts values at the codec boundary so they match the Zod schemas they
came from rather than the protobuf wire representation. The wire format itself is
unaffected — a message encoded here is byte-identical to one produced from the generated
`.proto`.
Decoded values aim to match the code ts-proto generates with the options listed in
[ts-proto runtime](#ts-proto-runtime).

| Proto3                                              | JS at runtime                | Notice                                                              |
| --------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------- |
| `string`                                            | `string`                     |                                                                       |
| `bool`                                              | `boolean`                    |                                                                       |
| `bytes`                                             | `Uint8Array`                 |                                                                       |
| `int32`<br>`uint32`<br>`sint32`<br>`fixed32`<br>`sfixed32`<br>`float`<br>`double` | `number` |                                                            |
| `int64`<br>`uint64`<br>`sint64`<br>`fixed64`<br>`sfixed64` | `number` or `bigint`  | `number` for `z.int()`, `bigint` for `z.int64()`/`z.uint64()`.        |
| `enum`                                              | `string`                     | The value name (`'VIEWER'`), not its id. An id the schema does not declare throws on decode. |
| `repeated`                                          | `Array`                      | Absent means `[]`. `null` encodes as absent.                          |
| `repeated` from a `z.set`                           | `Set`                        | Absent means an empty `Set`. ts-proto uses an `Array` instead.        |
| `map`                                               | `Record`                     | Keys are passed through verbatim, never camel cased. A 64-bit key decodes to its decimal string. `null` encodes as absent. |
| `oneof`                                             | `{ $case, value }`           | The shape `pz.oneOfUnion` produces. The last member on the wire wins. |
| `optional`                                          | absent key                   | A non-optional absent field decodes to its proto3 default instead.    |

Field keys are camelCase at runtime and snake_case in the `.proto`: a Zod `fullName`
is declared `full_name` and decodes back to `fullName`. A key whose casing does not round
trip through `snakeCase`/`camelCase` — an acronym such as `userID`, or a snake_case key —
makes the conversion throw: write it `userId`. So does a key whose JSON name differs,
such as `field_1`, whose `json_name` is `field1`: write it `field1`.

The value an absent field decodes to can be changed: see
[Absent value](#absent-value).

**Note on 64-bit integers.** A value outside the safe integer range decoded for a
`z.int()` field throws, validation or not.

Only the `protobufjs` well-known google types (`any`, `duration`, `empty`, `field_mask`,
`struct`, `timestamp`, `wrappers`) resolve at runtime. The conversions above do **not**
apply to them: they keep their `protobufjs` representation, so a `google.protobuf.Empty`
response — the default for a function without an `out` — decodes to an `Empty` message
instance rather than a plain `{}`, and a `google.protobuf.Timestamp` decodes to
`{ seconds, nanos }` with `seconds` as a `Long`. Any other imported type used as a field
or an rpc input/output throws, naming its import path. Extension imports (protovalidate,
gateway annotations) are ignored by the codecs but kept in `protoset`.

Values are validated by the Zod schemas instead of protovalidate. `validation`, returned
by `zodToRuntime`, is a `nice-grpc` server middleware: a request failing its schema
answers `INVALID_ARGUMENT`, a response failing its schema answers `INTERNAL`. Handlers
receive the schema's parsed output, so transforms and defaults apply.
