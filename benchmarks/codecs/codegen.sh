#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

OUT="src/.gen/$1"

rm -rf "$OUT"
mkdir -p "$OUT"

case "$1" in
protobuf-es)
    protoc --plugin=protoc-gen-es=node_modules/.bin/protoc-gen-es \
        --es_out="$OUT" --es_opt=target=ts shop.proto
    ;;
pbf)
    node_modules/.bin/pbf shop.proto > "$OUT/shop_pbf.js"
    node_modules/.bin/pbf --dts shop.proto > "$OUT/shop_pbf.d.ts"
    ;;
esac
