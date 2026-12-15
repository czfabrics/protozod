import { mergeProtosets } from '#proto3_protoset/helpers/merge_protosets'
import type { RpcService } from '#usage/classes/rpc_service'
import type { RpcContextExt } from '#usage/types/rpc_context_ext'
import { zodToRuntime } from '#usage/helpers/zod_to_runtime'
import type { RuntimeSettings } from '#usage/types/runtime_settings'
import type { Proto3RawFile } from '@czfabrics/zod-to-proto'
import type { Server, ServerAddBuilder } from 'nice-grpc'
import { ServerReflection, ServerReflectionService } from 'nice-grpc-server-reflection'

type RpcServerService<TContextExt extends RpcContextExt> = RpcService<
    TContextExt,
    RpcContextExt
>

export class RpcServer<TContextExt extends RpcContextExt = {}> {
    readonly #services: RpcServerService<TContextExt>[] = []
    #isLoaded = false

    public constructor(
        public readonly server: Server<TContextExt>,
        private readonly settings?: Partial<RuntimeSettings>
    ) {}

    public get services(): readonly RpcServerService<TContextExt>[] {
        return this.#services
    }

    public addService<TContextExtOutput extends RpcContextExt>(
        service: RpcService<TContextExt, TContextExtOutput>
    ): void {
        if (this.#isLoaded) {
            throw new Error(
                `Cannot add "${service.fullName}" once the services are loaded`
            )
        }

        if (this.#services.some(({ fullName }) => fullName === service.fullName)) {
            throw new Error(`Service "${service.fullName}" is already added`)
        }

        this.#services.push(service as RpcServerService<TContextExt>)
    }

    public intoRawFiles(): Proto3RawFile[] {
        const files = new Map<string, Proto3RawFile>()

        for (const service of this.#services) {
            const { packageName } = service.context
            const file = files.get(packageName) ?? { packageName, services: [] }

            file.services.push(service.intoRawService())
            files.set(packageName, file)
        }

        return [...files.values()]
    }

    public loadServices(): void {
        if (this.#isLoaded) {
            throw new Error('Services are already loaded')
        }

        this.#isLoaded = true

        const runtimes = this.intoRawFiles().map((raw) =>
            zodToRuntime(raw, this.settings)
        )

        for (const service of this.#services) {
            const runtime = runtimes.find(({ services }) => service.fullName in services)!

            let builder: Server<TContextExt> | ServerAddBuilder<TContextExt> = this.server

            for (const middleware of service.context.with) {
                builder = builder.with(middleware)
            }

            builder
                .with(runtime.validation)
                .add(runtime.services[service.fullName]!, service.implementations)
        }

        const serviceNames = this.#services.map(({ fullName }) => fullName)
        let reflection: ReturnType<typeof ServerReflection> | undefined

        this.server.add(ServerReflectionService, {
            serverReflectionInfo: (requests, context) => {
                reflection ??= ServerReflection(
                    mergeProtosets(runtimes.map(({ protoset }) => protoset)),
                    serviceNames
                )

                return reflection.serverReflectionInfo(requests, context)
            },
        })
    }
}
