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
`zodToProto` throw. Name one of them explicitly:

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
