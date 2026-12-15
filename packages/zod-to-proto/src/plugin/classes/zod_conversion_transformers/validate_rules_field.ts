import { Proto3ValidateFieldAnnotation } from '#plugin/types/buf_validate'
import type { Proto3ExtensionMessageValue } from '#proto3_definition/types/extension'
import {
    Proto3MessageField,
    type ReadOnlyProto3MessageField,
    type ReadOnlyProto3MessageFieldType,
} from '#proto3_definition/types/fields'
import { isZodLiteral } from '#zod_converter/helpers/is_zod_literal'
import { isZodSchemaOptional } from '#zod_converter/helpers/is_zod_schema_optional'
import type { ZodConversionContext } from '#zod_converter/types/conversion'
import type { ZodMessageFieldType } from '#zod_converter/types/messages'
import {
    type WithMaybeZodPassthrough,
    ZodPassthroughType,
} from '#zod_converter/types/passthroughs'
import type { ZodMessageFieldConversionTransformer } from '#zod_converter/types/transformers'
import type { ZodArray, ZodRecord, ZodSet, ZodType } from 'zod'
import type { $ZodChecks, $ZodRecordKey, $ZodStringFormatChecks } from 'zod/v4/core'

type ZodCheckDef = ($ZodChecks | $ZodStringFormatChecks)['_zod']['def']
type NumericBound = { value: number | bigint; inclusive: boolean }

const STRING_FORMAT_RULES = {
    ipv4: 'ipv4',
    ipv6: 'ipv6',
    cidrv4: 'ipv4_with_prefixlen',
    cidrv6: 'ipv6_with_prefixlen',
    hostname: 'hostname',
    uuid: 'uuid',
    guid: 'uuid',
    ulid: 'ulid',
} as const

export class ZodValidateRulesFieldConversionTransformer implements ZodMessageFieldConversionTransformer {
    transform(
        context: ZodConversionContext,
        schema: WithMaybeZodPassthrough<ZodMessageFieldType>,
        protoDefinition: ReadOnlyProto3MessageField
    ): ReadOnlyProto3MessageField {
        const rules = this.getRules(context, schema, protoDefinition.type)

        if (rules === undefined) {
            return protoDefinition
        }

        return Proto3MessageField.new({
            ...protoDefinition,
            extensions: [
                ...protoDefinition.extensions,
                Proto3ValidateFieldAnnotation.useExtension(rules),
            ],
        })
    }

    private getRules(
        context: ZodConversionContext,
        rootSchema: ZodType,
        type: ReadOnlyProto3MessageFieldType
    ): Proto3ExtensionMessageValue | undefined {
        const schema = ZodPassthroughType.pass<ZodType>(context.direction, rootSchema)
        const defs = this.getCheckDefs(schema)

        switch (type.internalName) {
            case 'int32':
            case 'int64':
            case 'uint32':
            case 'uint64':
            case 'float':
            case 'double': {
                const rules = this.getNumericRules(defs)

                return rules === undefined ? undefined : { [type.internalName]: rules }
            }
            case 'string': {
                const rules = this.getStringRules(schema, defs)

                return rules === undefined ? undefined : { string: rules }
            }
            case 'enum':
                return { enum: { defined_only: true } }
            case 'repeated':
                return this.getRepeatedRules(
                    context,
                    schema,
                    defs,
                    type,
                    isZodSchemaOptional(rootSchema)
                )
            case 'map':
                return this.getMapRules(context, schema, type)
            default:
                return undefined
        }
    }

    private getCheckDefs(schema: ZodType): ZodCheckDef[] {
        const ownDef = schema._zod.def as Partial<ZodCheckDef>
        const checks = schema._zod.def.checks ?? []

        return [
            ...(ownDef.check === undefined ? [] : [ownDef as ZodCheckDef]),
            ...checks.map((check) => check._zod.def as ZodCheckDef),
        ]
    }

    private isTighterBound(
        candidate: NumericBound,
        current: NumericBound | undefined,
        side: 'lower' | 'upper'
    ): boolean {
        if (current === undefined) {
            return true
        }

        if (candidate.value === current.value) {
            return !candidate.inclusive && current.inclusive
        }

        return side === 'lower'
            ? candidate.value > current.value
            : candidate.value < current.value
    }

    private getNumericRules(
        defs: readonly ZodCheckDef[]
    ): Proto3ExtensionMessageValue | undefined {
        let lower: NumericBound | undefined
        let upper: NumericBound | undefined

        for (const def of defs) {
            if (def.check !== 'greater_than' && def.check !== 'less_than') {
                continue
            }

            if (typeof def.value !== 'number' && typeof def.value !== 'bigint') {
                continue
            }

            const bound = { value: def.value, inclusive: def.inclusive }

            if (
                def.check === 'greater_than' &&
                this.isTighterBound(bound, lower, 'lower')
            ) {
                lower = bound
            }

            if (def.check === 'less_than' && this.isTighterBound(bound, upper, 'upper')) {
                upper = bound
            }
        }

        if (lower !== undefined && upper !== undefined && lower.value >= upper.value) {
            return undefined
        }

        const rules: Record<string, number | bigint> = {}

        if (lower !== undefined) {
            rules[lower.inclusive ? 'gte' : 'gt'] = lower.value
        }

        if (upper !== undefined) {
            rules[upper.inclusive ? 'lte' : 'lt'] = upper.value
        }

        return Object.keys(rules).length === 0 ? undefined : rules
    }

    private getStringRules(
        schema: ZodType,
        defs: readonly ZodCheckDef[]
    ): Proto3ExtensionMessageValue | undefined {
        if (isZodLiteral(schema)) {
            const values = schema._zod.def.values

            if (!values.every((value): value is string => typeof value === 'string')) {
                return undefined
            }

            return values.length === 1 ? { const: values[0] } : { in: values }
        }

        const rules: Record<string, string | boolean> = {}
        let hasFormatRule = false

        for (const def of defs) {
            if (def.check !== 'string_format') {
                continue
            }

            if ('prefix' in def && def.format === 'starts_with') {
                rules['prefix'] ??= def.prefix
            } else if ('suffix' in def && def.format === 'ends_with') {
                rules['suffix'] ??= def.suffix
            } else if ('includes' in def && def.format === 'includes') {
                if (def.position === undefined) {
                    rules['contains'] ??= def.includes
                }
            } else if (!hasFormatRule && def.format in STRING_FORMAT_RULES) {
                const format = def.format as keyof typeof STRING_FORMAT_RULES

                rules[STRING_FORMAT_RULES[format]] = true
                hasFormatRule = true
            }
        }

        return Object.keys(rules).length === 0 ? undefined : rules
    }

    private getRepeatedRules(
        context: ZodConversionContext,
        schema: ZodType,
        defs: readonly ZodCheckDef[],
        type: Extract<ReadOnlyProto3MessageFieldType, { internalName: 'repeated' }>,
        isOptional: boolean
    ): Proto3ExtensionMessageValue | undefined {
        const rules: Record<string, number | boolean | Proto3ExtensionMessageValue> = {}

        for (const def of defs) {
            if (def.check === 'min_length' || def.check === 'min_size') {
                rules['min_items'] = def.minimum
            } else if (def.check === 'max_length' || def.check === 'max_size') {
                rules['max_items'] = def.maximum
            } else if (def.check === 'length_equals') {
                rules['min_items'] = def.length
                rules['max_items'] = def.length
            } else if (def.check === 'size_equals') {
                rules['min_items'] = def.size
                rules['max_items'] = def.size
            }
        }

        if (isOptional) {
            delete rules['min_items']
        }

        const isSet = schema._zod.def.type === 'set'

        if (
            isSet &&
            type.inner.internalName !== 'message' &&
            type.inner.internalName !== 'imported_type'
        ) {
            rules['unique'] = true
        }

        const elementSchema = isSet
            ? (schema as ZodSet<ZodType>)._zod.def.valueType
            : (schema as ZodArray<ZodType>)._zod.def.element
        const items = this.getRules(context, elementSchema, type.inner)

        if (items !== undefined) {
            rules['items'] = items
        }

        return Object.keys(rules).length === 0 ? undefined : { repeated: rules }
    }

    private getMapRules(
        context: ZodConversionContext,
        schema: ZodType,
        type: Extract<ReadOnlyProto3MessageFieldType, { internalName: 'map' }>
    ): Proto3ExtensionMessageValue | undefined {
        const recordDef = (schema as ZodRecord<$ZodRecordKey & ZodType, ZodType>)._zod.def
        const keys = this.getRules(context, recordDef.keyType, type.key)
        const values = this.getRules(context, recordDef.valueType, type.value)
        const rules: Record<string, Proto3ExtensionMessageValue> = {}

        if (keys !== undefined) {
            rules['keys'] = keys
        }

        if (values !== undefined) {
            rules['values'] = values
        }

        return Object.keys(rules).length === 0 ? undefined : { map: rules }
    }
}
