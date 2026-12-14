## Plugin

### Custom Type

```ts
import { Proto3ImportedType } from '{{ pkg.name }}'

export const Proto3Empty = {
    useType: () => {
        return Proto3ImportedType.new({
            importPath: 'google/protobuf/empty.proto',
            typeReference: 'google.protobuf.Empty',
        })
    },
} as const
```

### Void type

A function without `in` or `out` takes `google.protobuf.Empty` there. The
`protoVoidType` setting replaces it with any `Proto3ImportedType` or
`Proto3Message`, for both `zodToProto` and `zodToRuntime`:

```ts
zodToProto(<...>, {
    protoVoidType: Proto3ImportedType.new({
        importPath: 'acme/common/v1/void.proto',
        typeReference: 'acme.common.v1.Void',
    }),
})
```

`zodToRuntime` only resolves the `protobufjs` well-known google types: any other
imported type throws there, naming its import path.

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

### Custom Extension

```ts
import { Proto3Extension, Proto3ImportedType } from '{{ pkg.name }}'

export const Proto3ValidateFieldAnnotation = {
    useType: function () {
        return Proto3ImportedType.new({
            importPath: 'buf/validate/validate.proto',
            typeReference: 'buf.validate.field',
        })
    },
    useExtension: function (value: { required?: boolean }) {
        return Proto3Extension.new({
            key: this.useType(),
            value,
        })
    },
} as const
```

### Zod Conversion Transformer

This package allows you to write custom transformers to modify Protobuf definitions after converting from Zod schemas.

**Available transformers:**

- `ZodDeprecatedMessageConversionTransformer`
- `ZodMessageNameIncludedInFieldConversionTransformer`
- `ZodEnumNameIncludedInFieldConversionTransformer`
- `ZodMessageNameConversionTransformer`
- `ZodDeprecatedFieldConversionTransformer`
- `ZodRequiredPresenceFieldConversionTransformer`
- `ZodValidateRulesFieldConversionTransformer`
- `ZodPackedFieldConversionTransformer`
- `ZodDeprecatedOneOfFieldConversionTransformer`
- `ZodRequiredOneOfFieldConversionTransformer`
- `ZodDeprecatedEnumConversionTransformer`
- `ZodEnumNameConversionTransformer`

#### Writing a transformer

```ts
import {
    isZodSchemaDeprecated,
    Proto3Deprecated,
    WithMaybeZodPassthrough,
    ZodConversionContext,
    ZodMessageFieldConversionTransformer,
    ZodMessageFieldType,
    type ReadOnlyProto3MessageField,
} from '{{ pkg.name }}'

export class ZodDeprecatedFieldConversionTransformer implements ZodMessageFieldConversionTransformer {
    transform(
        context: ZodConversionContext,
        schema: WithMaybeZodPassthrough<ZodMessageFieldType>,
        protoDefinition: ReadOnlyProto3MessageField
    ): ReadOnlyProto3MessageField {
        const isDeprecated = isZodSchemaDeprecated(context, schema)

        if (!isDeprecated) {
            return protoDefinition
        }

        return protoDefinition.clone({
            extensions: [
                ...protoDefinition.extensions,
                Proto3Deprecated.useExtension(true),
            ],
        })
    }
}
```

#### Using a Transformer

```ts
zodToProto(
    <...>,
    {
        transformers: {
            message: [],
            messageField: [new ZodDeprecatedFieldConversionTransformer()],
            messageOneOfField: [],
            enum: [],
        },
    }
)
```
