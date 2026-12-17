import {
    MessageIn,
    MessageOut,
    Proto3HttpAnnotation,
    Proto3Message,
    type Proto3RpcRawFunction,
    zodToProto,
} from '@czfabrics/zod-to-proto'
import fs from 'fs'
import path from 'path'
import { getServiceCopies, getShopServices, SHOP_FUNCTIONS } from '../dummy/schemas'

const generateProtoContent = function (service: {
    name: string
    packageName: string
}): string {
    const httpPathPrefix = `${service.packageName}.${service.name}`

    const functions: Proto3RpcRawFunction[] = Object.entries(SHOP_FUNCTIONS).map(
        ([methodName, { input, output, http }]) => {
            const httpExtension: Record<string, string> = {
                [http.method]: `/${httpPathPrefix}/${methodName}`,
            }

            if (http.method !== 'get') {
                httpExtension.body = '*'
            }

            return {
                name: methodName,
                typePrefix: methodName,
                in: MessageIn.new(input),
                inStream: false,
                out: MessageOut.new(output),
                outStream: false,
                comments: [],
                extensions: [Proto3HttpAnnotation.useExtension(httpExtension)],
            }
        }
    )

    return zodToProto(
        {
            syntax: 'proto3',
            packageName: service.packageName,
            services: [{ name: service.name, functions, comments: [] }],
        },
        {
            protoVoidType: Proto3Message.new({
                name: 'Empty',
                comments: [],
                extensions: [],
                fields: [],
            }),
        }
    )
}

const run = async function () {
    const protoServicesPath = path.resolve(import.meta.dirname, 'proto', 'services')

    await fs.promises.rm(protoServicesPath, { force: true, recursive: true })

    for (const service of getShopServices(getServiceCopies())) {
        const folderPath = path.resolve(
            import.meta.dirname,
            'proto',
            ...service.packageName.split('.')
        )

        await fs.promises.mkdir(folderPath, { recursive: true })
        await fs.promises.writeFile(
            path.join(folderPath, 'shop_service.proto'),
            generateProtoContent(service)
        )
    }
}

run().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
