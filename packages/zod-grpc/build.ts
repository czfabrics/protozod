// @ts-nocheck

import { isAbsolute } from 'node:path'
import { rolldown, type InputOptions, type OutputOptions } from 'rolldown'

const INPUT_CONFIGURATION: InputOptions = {
    input: ['index.ts', 'effect.ts', 'nestjs.ts'],
    external: (id) => !id.startsWith('.') && !id.startsWith('#') && !isAbsolute(id),
    platform: 'neutral',
    transform: {
        target: 'esnext',
    },
    tsconfig: './tsconfig.json',
} as const

const ESM_OUTPUT_CONFIGURATION: OutputOptions = {
    dir: '.dist',
    entryFileNames: '[name].mjs',
    format: 'esm',
    preserveModules: true,
    preserveModulesRoot: '.',
    minify: false,
    sourcemap: false,
} as const

const CJS_OUTPUT_CONFIGURATION: OutputOptions = {
    dir: '.dist',
    entryFileNames: '[name].cjs',
    format: 'cjs',
    preserveModules: true,
    preserveModulesRoot: '.',
    minify: false,
    sourcemap: false,
} as const

rolldown(INPUT_CONFIGURATION)
    .then((bundle) =>
        Promise.all([
            bundle.write(ESM_OUTPUT_CONFIGURATION),
            bundle.write(CJS_OUTPUT_CONFIGURATION),
        ]).finally(() => bundle.close())
    )
    .then(() => {
        console.log('Build succeeded')
    })
    .catch((error) => {
        console.error('Build failed:', error)

        process.exitCode = 1
    })
