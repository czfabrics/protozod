## Compatibility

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
