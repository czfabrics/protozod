#!/usr/bin/env bash
set -euo pipefail

if ! git diff --quiet || ! git diff --cached --quiet; then
    echo 'Commit or stash your changes first: the release commit takes everything under packages/.' >&2
    exit 1
fi

changeset version
bun install
bun run generate:readme

version="$(bun --print 'require("./packages/zod-to-proto/package.json").version')"

git add --all .changeset bun.lock packages
git commit --message "chore(release): v${version}"
