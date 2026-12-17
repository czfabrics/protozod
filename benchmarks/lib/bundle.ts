import { build } from 'esbuild'
import path from 'node:path'

export const bundle = async function (
    variantDir: string,
    entry: string,
    outfile: string
): Promise<void> {
    await build({
        absWorkingDir: variantDir,
        entryPoints: [path.join(variantDir, entry)],
        outfile,
        tsconfig: path.join(variantDir, 'tsconfig.json'),
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node24',
        banner: { js: 'globalThis.__benchModuleStart = performance.now();' },
        logLevel: 'error',
    })
}

if (import.meta.main) {
    const [variantDir, entry, outfile] = process.argv.slice(2)

    await bundle(path.resolve(variantDir!), entry!, path.resolve(outfile!))
}
