#!/usr/bin/env bash
set -euo pipefail

for package_directory in packages/*/; do
    name="$(bun --print "require('./${package_directory}package.json').name")"
    version="$(bun --print "require('./${package_directory}package.json').version")"
    tag="${name}@${version}"

    if git rev-parse --quiet --verify "refs/tags/${tag}" > /dev/null; then
        echo "Skipping ${tag}: it already exists"
        continue
    fi

    changes="$(awk -v version="${version}" '
        /^## / { if (found) exit; if ($2 == version) { found = 1; next } }
        found { print }
    ' "${package_directory}CHANGELOG.md" | sed -e '/./,$!d' -e :a -e '/^\n*$/{$d;N;ba' -e '}')"

    if [[ -z "${changes}" ]]; then
        echo "No ${version} section in ${package_directory}CHANGELOG.md" >&2
        exit 1
    fi

    git tag "${tag}" --cleanup=whitespace \
        --message "Release ${name} ${version}" --message "${changes}"
    echo "Created ${tag}"
done
