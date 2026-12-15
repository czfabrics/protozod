import tsconfigPaths from 'vite-tsconfig-paths'
import { defineProject, mergeConfig } from 'vitest/config'
import { vitestDefaultConfig } from '../../vitest.config'
import packageInfo from './package.json'

export default mergeConfig(
    vitestDefaultConfig,
    defineProject({
        plugins: [
            tsconfigPaths({
                projects: ['tsconfig.alias.json'],
            }),
        ],
        test: {
            name: packageInfo.name,
            typecheck: {
                enabled: true,
                tsconfig: './tsconfig.typecheck.json',
            },
        },
    })
)
