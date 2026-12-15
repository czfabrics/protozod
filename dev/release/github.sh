#!/usr/bin/env bash
set -euo pipefail

for package_directory in packages/*/; do
    name="$(bun --print "require('./${package_directory}package.json').name")"
    version="$(bun --print "require('./${package_directory}package.json').version")"
    tag="${name}@${version}"

    if ! git rev-parse --quiet --verify "refs/tags/${tag}" > /dev/null; then
        echo "No ${tag} tag: run dev/release/tag.sh first" >&2
        exit 1
    fi

    if gh release view "${tag}" > /dev/null 2>&1; then
        echo "Skipping ${tag}: its GitHub release already exists"
        continue
    fi

    prerelease_flags=()
    if [[ "${version}" == *-* ]]; then
        prerelease_flags=(--prerelease --latest=false)
    fi

    gh release create "${tag}" --verify-tag --title "${name} ${version}" "${prerelease_flags[@]}" \
        --notes "$(git tag --list --format='%(contents:body)' "${tag}")"
done
