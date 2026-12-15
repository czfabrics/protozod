# zod-to-proto

| Package                                                  | Purpose                           |
| -------------------------------------------------------- | --------------------------------- |
| [`@czfabrics/zod-to-proto`](packages/zod-to-proto#readme) | Zod schemas to proto3 definitions |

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
| `bun run build`            | Builds every package                              |
| `bun run test`             | Runs the tests of every package, in watch mode    |
| `bun run typecheck`        | Typechecks every package                          |
| `bun run lint`             | Lints the repository                              |
| `bun run format:all`       | Formats the repository                            |
| `bun run generate:readme`  | Regenerates each package's `README.md`            |
| `update-external-protos`   | Refreshes `external_proto/` (dev shell only)      |
