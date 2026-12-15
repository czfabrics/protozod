## ts-proto runtime

`zodToRuntime` aims to encode and decode the same values as the code
[ts-proto](https://github.com/stephenh/ts-proto) generates from the `.proto`
written by `zodToProto`, when ts-proto runs with these options:

```
outputServices=generic-definitions
env=node
useExactTypes=false
useOptionals=messages
enumsAsLiterals=true
annotateFilesWithVersion=true
initializeFieldsAsUndefined=false
outputIndex=true
comments=false
typePrefix=_
exportCommonSymbols=false
oneof=unions-value
unrecognizedEnum=false
stringEnums=true
esModuleInterop=true
```

A service built on either side can then talk to the other, and a value read
through `zodToRuntime` has the shape a ts-proto client expects, except a field
from a `z.set`: a `Set` here, an `Array` in ts-proto, the same bytes on the wire.

### Options that shape the values

These decide what a decoded value looks like, so the runtime has to match them.

| Option                              | Value shape                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `oneof=unions-value`                | A oneof is `{ $case, value }`, the shape `pz.oneOfUnion` builds.                                              |
| `stringEnums=true`                  | An enum value is its name as a string, not its number.                                                        |
| `enumsAsLiterals=true`              | Enums are `as const` objects with a literal union type, no TS `enum`.                                         |
| `unrecognizedEnum=false`            | No `UNRECOGNIZED` member: an undeclared enum value is not a value.                                            |
| `useOptionals=messages`             | A message or a proto3 `optional` field may be absent; any other field is always present, at its default.      |
| `initializeFieldsAsUndefined=false` | An absent optional field is a missing key, not a key set to `undefined`; a oneof still starts as `undefined`. |
| `env=node`                          | `bytes` is a `Buffer`.                                                                                        |

### Where the runtime differs today

- `bytes` decodes to a `Uint8Array`, where ts-proto gives a `Buffer`.
- A 64-bit integer from `z.int64()` or `z.uint64()` decodes to a `bigint`, where
  ts-proto, without `forceLong`, gives a `number`.

### Options that only shape the generated code

These change the TypeScript ts-proto writes, not the values it exchanges:
`outputServices=generic-definitions`, `useExactTypes=false`,
`annotateFilesWithVersion=true`, `outputIndex=true`, `comments=false`,
`typePrefix=_`, `exportCommonSymbols=false` and `esModuleInterop=true`.
