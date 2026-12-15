import { Proto3ProtosetExternalDescriptorRoot } from '#proto3_protoset/classes/proto3_protoset_external_descriptor_root'
import descriptor from 'protobufjs/ext/descriptor/index.js'
import { describe, test, vi } from 'vitest'

describe('`Proto3ProtosetExternalDescriptorRoot` test suite', () => {
    test('Testing that the vendored files resolve with their custom options', async ({
        expect,
    }) => {
        const { root, files } = new Proto3ProtosetExternalDescriptorRoot().get()

        expect(root.lookupType('google.protobuf.FileDescriptorSet')).toBeDefined()
        expect(root.lookup('buf.validate.field')).not.toBeNull()
        expect(files.map((file) => (file as unknown as { name: string }).name)).toContain(
            'google/api/annotations.proto'
        )
    })

    test('Testing that an instance decodes the vendored set once', async ({
        expect,
        onTestFinished,
    }) => {
        const decode = vi.spyOn(descriptor.FileDescriptorSet, 'decode')
        onTestFinished(() => decode.mockRestore())

        const externalDescriptorRoot = new Proto3ProtosetExternalDescriptorRoot()

        expect(externalDescriptorRoot.get()).toBe(externalDescriptorRoot.get())
        expect(decode).toHaveBeenCalledOnce()
    })
})
