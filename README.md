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

## Examples

`examples/` holds a todo list served and called over gRPC from one
`RpcContract`, in two flavours:

| Example                  | Uses                          |
| ------------------------ | ----------------------------- |
| `examples/effect-todo`   | `@czfabrics/zod-grpc/effect`  |
| `examples/nestjs-todo`   | `@czfabrics/zod-grpc/nestjs`  |

They import the packages from their built `.dist`: run `bun run build` first.
Then, from an example's folder, in two terminals:

```sh
bun run server   # listens on 0.0.0.0:50051
bun run client   # creates, completes, deletes and lists todos
```

`ADDRESS` overrides the address of either, like `ADDRESS=localhost:50052`.
Run them with `bun`: the NestJS one needs the decorator metadata that `tsx`
does not emit.

## Benchmarks

`benchmarks/` serves one dummy shop service with each published version, with
this checkout and without either: `v0.2.0/` generates `.proto` files with
`zod-to-proto` then ts-proto code, `v0.3.0/` uses `zod-grpc` at runtime,
`local/` builds `packages/` first and uses that `zod-grpc`, `hono/` serves JSON
over HTTP/1.1 with no gRPC. `codecs/` adds the `pbf` and `protobuf-es` codecs to
the micro-benchmarks only. From the dev shell, which provides the `protoc` that
`v0.2.0` and `protobuf-es` need:

```sh
cd benchmarks
bun run install:all   # installs benchmarks/ and every variant
node run.ts           # about 12 minutes; --quick takes about 2
```

| Option                  | Default                                           |
| ----------------------- | ------------------------------------------------- |
| `--quick`               | shorter runs and fewer of them                    |
| `--only`                | `install,build,startup,micro,load`                |
| `--variants`            | `v0.2.0,v0.3.0,local,hono`; the first is the base |
| `--codecs`              | `pbf,protobuf-es`: micro only, `''` skips         |
| `--copies`              | `1,25`: services built and started                |
| `--build-runs`          | `3`                                               |
| `--startup-runs`        | `10`                                              |
| `--micro-budget`        | `1000`: ms per codec operation                    |
| `--scenarios`           | `GetProduct,ListProducts,CreateOrder,Mixed`       |
| `--users`               | `1,16,64,256`: concurrent virtual users           |
| `--duration`/`--warmup` | `10000`/`2000` ms per load run                    |
| `--workers`             | `3`: load generator threads                       |
| `--connections`         | `4`: gRPC connections                             |
| `--sim-users`           | `500`: users with a think time, `0` skips         |
| `--think-time`          | `100` ms                                          |

The report is printed and written to `benchmarks/results/<date>.{md,json}`.
Close other heavy processes first: the server and the load generator share the
machine. What each number measures is in
[`docs/benchmarks.md`](docs/benchmarks.md).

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

### Beta

```sh
bun run beta:enter   # switch to beta versions, commit .changeset/pre.json
bun run release      # 0.3.0-beta.0, then 0.3.0-beta.1, ... one per release
bun run beta:exit    # switch back, commit .changeset/pre.json
bun run release      # 0.3.0
```

Between `beta:enter` and `beta:exit`, `release` runs the same steps, except:

- The version is the one the changesets ask for, suffixed `-beta.<n>`, where
  `<n>` grows by one with each release.
- Both packages are published under the npm `beta` tag:
  `npm install @czfabrics/zod-to-proto` keeps installing the stable version,
  `@czfabrics/zod-to-proto@beta` installs the beta.
- The GitHub releases are prereleases, never marked as latest.
- Each beta gets its own changelog section and tag. The changesets it used move
  to `.changeset/pre/`, so the stable release lists them all again in one
  section.

After `beta:exit`, the next `release` is the stable one, even without a new
changeset; it deletes `.changeset/pre.json` and `.changeset/pre/`.

- `beta:enter` and `beta:exit` commit, taking along anything already staged.
- `beta:enter` fails when already in beta, `beta:exit` when not.
