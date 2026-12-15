import { ReadOnly } from '#core/types/read_only'

export type GetNewParams<T> =
    | Omit<
          T,
          | 'id'
          | 'internalName'
          | 'clone'
          | 'duplicate'
          | 'addPrefix'
          | 'propagateTypePrefix'
          | 'computeNewIndexForFields'
          | 'getDeepMessages'
          | 'getDeepImportedTypes'
          | 'getDeepImportedTypesWithoutExtensions'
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
              | 'addPrefix'
              | 'propagateTypePrefix'
              | 'computeNewIndexForFields'
              | 'getDeepMessages'
              | 'getDeepImportedTypes'
              | 'getDeepImportedTypesWithoutExtensions'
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
          | 'addPrefix'
          | 'propagateTypePrefix'
          | 'computeNewIndexForFields'
          | 'getDeepMessages'
          | 'getDeepImportedTypes'
          | 'getDeepImportedTypesWithoutExtensions'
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
              | 'addPrefix'
              | 'propagateTypePrefix'
              | 'computeNewIndexForFields'
              | 'getDeepMessages'
              | 'getDeepImportedTypes'
              | 'getDeepImportedTypesWithoutExtensions'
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
    | 'addPrefix'
    | 'propagateTypePrefix'
    | 'computeNewIndexForFields'
    | 'getDeepMessages'
    | 'getDeepImportedTypes'
    | 'getDeepImportedTypesWithoutExtensions'
    | 'getNextIndex'
    | 'getProtosetOptionName'
    | 'getProtoOptionName'
    | 'getTypeReference'
>
