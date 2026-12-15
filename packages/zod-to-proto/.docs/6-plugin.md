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
`Proto3Message`:

```ts
zodToProto(<...>, {
    protoVoidType: Proto3ImportedType.new({
        importPath: 'acme/common/v1/void.proto',
        typeReference: 'acme.common.v1.Void',
    }),
})
```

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
