import type * as protobuf from 'protobufjs'

export type Proto3ProtosetOptions = Readonly<Record<string, unknown>>

export type Proto3ProtosetContext = {
    packageName: string
    externalRoot: protobuf.Root
}

export type Proto3ProtosetDescriptorRootConstructor = typeof protobuf.Root & {
    fromDescriptor(set: protobuf.Message): protobuf.Root
}

export type Proto3ProtosetExternalSet = {
    root: protobuf.Root
    files: readonly protobuf.Message[]
}

export type Proto3ProtosetTypeDescriptor = {
    type: number
    type_name?: string
}

export type Proto3ProtosetFieldDescriptor = Proto3ProtosetTypeDescriptor & {
    name: string
    number: number
    label: number
    json_name: string
    oneof_index?: number
    proto3_optional?: boolean
    options?: Proto3ProtosetOptions
}

export type Proto3ProtosetMessageDescriptor = {
    name: string
    field: Proto3ProtosetFieldDescriptor[]
    nested_type: Proto3ProtosetMessageDescriptor[]
    enum_type?: Proto3ProtosetEnumDescriptor[]
    oneof_decl: { name: string; options?: Proto3ProtosetOptions }[]
    options?: Proto3ProtosetOptions | { map_entry: true }
}

export type Proto3ProtosetEnumDescriptor = {
    name: string
    value: { name: string; number: number; options?: Proto3ProtosetOptions }[]
    options?: Proto3ProtosetOptions
}

export type Proto3ProtosetServiceDescriptor = {
    name: string
    method: {
        name: string
        input_type: string
        output_type: string
        client_streaming: boolean
        server_streaming: boolean
        options?: Proto3ProtosetOptions
    }[]
    options?: Proto3ProtosetOptions
}

export type Proto3ProtosetFileDescriptor = {
    name: string
    package: string
    syntax: 'proto3'
    dependency: string[]
    message_type: Proto3ProtosetMessageDescriptor[]
    service: Proto3ProtosetServiceDescriptor[]
    options?: Proto3ProtosetOptions
}
