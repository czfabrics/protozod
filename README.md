# protozod

| Package                                                  | Purpose                                     |
| -------------------------------------------------------- | ------------------------------------------- |
| [`@czfabrics/zod-to-proto`](packages/zod-to-proto#readme) | Zod schemas to proto3 definitions           |
| [`@czfabrics/zod-grpc`](packages/zod-grpc#readme)         | gRPC runtime, servers and clients from them |

## Development

Enter the dev shell (`nix develop`), which provides `bun`, `node`, `protoc` and
`gh`, then run from the repository root:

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
bun run changeset   # write a changeset, commit it with its change
bun run release     # release everything the pending changesets describe
```

`release` runs, stopping at the first failure:

1. `dev/release/version.sh` bumps the versions, writes each `CHANGELOG.md` and
   commits them as `chore(release): v<version>`, then the branch is pushed.
2. `dev/release/tag.sh` tags each package on the current commit with its
   version's changelog section, then the tags are pushed.
3. It asks for confirmation, then builds and publishes both packages with
   `bun publish`.
4. `dev/release/github.sh` creates each tag's GitHub release, with the same
   notes.

- Up to the confirmation, `release` can be run again: an unpublished version is
  kept rather than bumped, and its tags are recreated on the current commit and
  force-pushed. Answer anything but `y` to stop there.
- After it, nothing can be run again: a published version is final. If a step
  fails there, finish by hand (`bun publish` in the package left, or
  `dev/release/github.sh`, which skips the releases that exist).
- A changeset added after a stopped run bumps past the unpublished version.
- Never publish with `changeset publish` or `npm publish`: only `bun publish`
  turns `workspace:^` into a real version range.
- `release` refuses to run with uncommitted changes, since its release commit
  takes everything under `packages/`.
- `bun publish` uses your npm login (`npm login`, or a token in `~/.npmrc`), and
  `gh` your GitHub login (`gh auth login`, once).
