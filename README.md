# protozod

| Package                                                  | Purpose                                     |
| -------------------------------------------------------- | ------------------------------------------- |
| [`@czfabrics/zod-to-proto`](packages/zod-to-proto#readme) | Zod schemas to proto3 definitions           |
| [`@czfabrics/zod-grpc`](packages/zod-grpc#readme)         | gRPC runtime, servers and clients from them |

## Development

Enter the dev shell (`nix develop`), which provides `bun`, `node` and `protoc`,
then run from the repository root:

```sh
bun install
bun run build
bun run test
```

| Command                    | Does                                              |
| -------------------------- | ------------------------------------------------- |
| `bun run build`            | Builds every package, `zod-to-proto` first        |
| `bun run test`             | Runs the tests of every package, in watch mode    |
| `bun run typecheck`        | Typechecks every package                          |
| `bun run lint`             | Lints the repository                              |
| `bun run format:all`       | Formats the repository                            |
| `bun run generate:readme`  | Regenerates each package's `README.md`            |
| `update-external-protos`   | Refreshes `external_proto/` (dev shell only)      |

`zod-grpc` imports `@czfabrics/zod-to-proto` from its built `.dist`: run
`bun run build` after changing `zod-to-proto`, before testing or typechecking
`zod-grpc`, or it sees the previous build.

## Release

Both packages always share one version: a changeset for either bumps both.

```sh
bun run changeset          # describe a change, commit the file with it
bun run version:packages   # bump the versions and changelogs, commit them
bun run release            # build, publish both packages, tag them
git push --follow-tags
```

- Publish with `bun run release`, never `changeset publish` or `npm publish`:
  only `bun publish` turns `workspace:^` into a real version range.
- `version:packages` refuses to run with uncommitted changes, since its
  `chore(release): v<version>` commit takes everything under `packages/`.
- `bun publish` uses your npm login (`npm login`, or a token in `~/.npmrc`).
- Each tag's description is its version's section of `CHANGELOG.md`. The tags
  are only created locally: push them.
