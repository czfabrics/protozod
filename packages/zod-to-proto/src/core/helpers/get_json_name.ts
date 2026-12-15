//// mirrors protoc's ToJsonName, which differs from camelCase around digits
export const getJsonName = function (fieldName: string): string {
    return fieldName.replaceAll(/_(.?)/g, (_, next: string) => next.toUpperCase())
}
