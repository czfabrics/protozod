#!/usr/bin/env bash
# `buf build` and `buf generate` with ts-proto, run through plain protoc.
set -euo pipefail

cd "$(dirname "$0")"

EXTERNAL_PROTO=../../external_proto/proto
PROTO_FILES=$(cd proto && find services -name '*.proto' | sort)

TS_PROTO_OPTIONS=(
    outputServices=generic-definitions
    env=node
    useExactTypes=false
    useOptionals=messages
    enumsAsLiterals=true
    annotateFilesWithVersion=true
    initializeFieldsAsUndefined=false
    outputIndex=true
    comments=false
    typePrefix=_
    exportCommonSymbols=false
    oneof=unions-value
    unrecognizedEnum=false
    stringEnums=true
    esModuleInterop=true
)

case "${1:-all}" in
protoset)
    mkdir -p proto/.gen
    # shellcheck disable=SC2086
    protoc -I proto -I "$EXTERNAL_PROTO" --include_imports \
        --descriptor_set_out=proto/.gen/protoset.bin $PROTO_FILES
    ;;
ts)
    rm -rf src/.gen
    mkdir -p src/.gen
    # shellcheck disable=SC2086
    protoc -I proto -I "$EXTERNAL_PROTO" \
        --plugin=protoc-gen-ts_proto=node_modules/.bin/protoc-gen-ts_proto \
        --ts_proto_out=src/.gen \
        --ts_proto_opt="$(IFS=,; echo "${TS_PROTO_OPTIONS[*]}")" \
        $PROTO_FILES
    ;;
all)
    "$0" protoset
    "$0" ts
    ;;
esac
