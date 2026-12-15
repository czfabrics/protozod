## Plugin

### Void type

`zodToRuntime` takes the `protoVoidType` setting of `zodToProto`, but only
resolves the `protobufjs` well-known google types: any other imported type
throws there, naming its import path.

### Absent value

The value an absent field decodes to at runtime comes from the
`absentValueStrategy` setting of `zodToRuntime`. The default strategy returns a
copy of the matching entry of `PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES`, and
`undefined` leaves the key out. Pass your own values to change them:

```ts
zodToRuntime(<...>, {
    absentValueStrategy: new Proto3RuntimeDefaultAbsentValueStrategy({
        ...PROTO3_RUNTIME_DEFAULT_ABSENT_VALUES,
        bytes: Buffer.alloc(0),
    }),
})
```

An enum always falls back to its value numbered 0. To change that too, implement
`Proto3RuntimeAbsentValueStrategy`, whose `getAbsentValue(field)` receives the
`protobufjs` field.
