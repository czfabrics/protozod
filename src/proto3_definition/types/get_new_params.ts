import { ReadOnly } from '#core/types/read_only'

export type GetNewParams<T> =
    | Omit<
          T,
          | 'id'
          | 'internalName'
          | 'clone'
          | 'duplicate'
          | 'updateDeepInnerType'
          | 'addPrefix'
          | 'propagateTypePrefix'
          | 'computeNewIndexForFields'
          | 'getDeepMessages'
          | 'getDeepImportedTypes'
          | 'getDeepImportedTypesWithoutExtensions'
          | 'getDeepInnerType'
          | 'getNextIndex'
          | 'getProtosetOptionName'
          | 'getProtoOptionName'
          | 'getTypeReference'
      >
    | ReadOnly<
          Omit<
              T,
              | 'id'
              | 'internalName'
              | 'clone'
              | 'duplicate'
              | 'updateDeepInnerType'
              | 'addPrefix'
              | 'propagateTypePrefix'
              | 'computeNewIndexForFields'
              | 'getDeepMessages'
              | 'getDeepImportedTypes'
              | 'getDeepImportedTypesWithoutExtensions'
              | 'getDeepInnerType'
              | 'getNextIndex'
              | 'getProtosetOptionName'
              | 'getProtoOptionName'
              | 'getTypeReference'
          >
      >

export type GetOverrideParams<T> =
    | Omit<
          T,
          | 'internalName'
          | 'clone'
          | 'duplicate'
          | 'updateDeepInnerType'
          | 'addPrefix'
          | 'propagateTypePrefix'
          | 'computeNewIndexForFields'
          | 'getDeepMessages'
          | 'getDeepImportedTypes'
          | 'getDeepImportedTypesWithoutExtensions'
          | 'getDeepInnerType'
          | 'getNextIndex'
          | 'getProtosetOptionName'
          | 'getProtoOptionName'
          | 'getTypeReference'
      >
    | ReadOnly<
          Omit<
              T,
              | 'internalName'
              | 'clone'
              | 'duplicate'
              | 'updateDeepInnerType'
              | 'addPrefix'
              | 'propagateTypePrefix'
              | 'computeNewIndexForFields'
              | 'getDeepMessages'
              | 'getDeepImportedTypes'
              | 'getDeepImportedTypesWithoutExtensions'
              | 'getDeepInnerType'
              | 'getNextIndex'
              | 'getProtosetOptionName'
              | 'getProtoOptionName'
              | 'getTypeReference'
          >
      >

export type GetAnyNewParams<T> = Omit<
    T,
    | 'id'
    | 'clone'
    | 'duplicate'
    | 'updateDeepInnerType'
    | 'addPrefix'
    | 'propagateTypePrefix'
    | 'computeNewIndexForFields'
    | 'getDeepMessages'
    | 'getDeepImportedTypes'
    | 'getDeepImportedTypesWithoutExtensions'
    | 'getDeepInnerType'
    | 'getNextIndex'
    | 'getProtosetOptionName'
    | 'getProtoOptionName'
    | 'getTypeReference'
>
