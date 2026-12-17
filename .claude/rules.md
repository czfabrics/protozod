# Rules

Add new rules below as their own subsection — this file is already imported from
`CLAUDE.md`, so nothing else needs to change for a new rule to take effect.

## Comments

- **Write no comments by default.** The code is expected to document itself: a well-named
  function, variable, or class is enough. Never add a comment that restates what the code
  already says, nor JSDoc/docblocks on top of a self-explanatory member.
- **The only accepted exceptions** are things a reader cannot deduce from the code itself:
  a side effect, a non-obvious external constraint, a deliberate workaround. One short
  line each, and one line only — a constraint that needs a paragraph to state is
  documentation, so write it in `docs/` and let the comment name that file if it must
  point somewhere.
- **Why a change was made goes in the commit message, never in a comment.** Justifying an
  edit, recalling what the code used to do, or arguing for a decision reads as an exception
  above, but it is not one: the history already carries it, and the comment is stale noise
  the moment the next change lands.
- Don't remove existing comments as a drive-by; this rule governs the comments you write.

## Nix packages

- **A missing package is brought in with `nix-shell -p`, and with nothing else.** Not
  `nix profile install`, not `nix-env -i`, not `nix-channel --add`, not `nix shell` against
  a registry: each of those either escapes the revision the repository pins or drags in a
  channel nobody asked for.
- Use it inline — `nix-shell -p <package> --run '<command>'` — so nothing outlives the
  command that needed it. Nothing prompts for it, and `--run` carries a command no
  permission rule ever reads, so this rule is the only check there is: say what you
  are about to run and why, rather than retrying it in another shape.
- **A package needed on every run belongs in `flake.nix`**, not in a
  `nix-shell` invocation repeated by hand.
- **Never refresh a pin.** `nix flake update`, `nix flake lock`, and editing a `flake.lock`
  are the operator's call, exactly like `terraform apply`.

## Documentation

- **A change is unfinished while the documentation still describes the old behaviour.**
  Before calling any task done, look for what you just invalidated — a step, a path, a
  port, a command, a prerequisite, an ordering — and correct it in the same commit.
- **Search rather than recall.** Grep the value you changed across the documentation
  instead of trusting your memory of where it appears; a stale port in a setup guide costs
  a debugging session that the code itself would never have caused.
- New behaviour reachable by hand needs its steps written down, in the guide a reader
  already follows, not in a new document beside it. A `docs/` file explains a step, it
  never stands in for one.

## README and `docs/`

- **`README.md` is what a reader runs the repository with, not what explains it.** A
  section holds the commands, the arguments they take, the files involved, and the traps
  that bite on a first run — nothing past that. Wrap at 80 columns.
- **Rationale is not part of that.** Why a mount is shaped the way it is, what the
  rejected alternative would have cost, how a mechanism works underneath: none of it
  helps the reader typing the command, and all of it buries what would. It goes in
  `docs/`.
- **Cut rather than smooth.** A sentence that restates its neighbour, qualifies a case
  nobody meets, or argues a decision already made is noise, and rephrasing it keeps the
  noise. Adding a paragraph to a section is a reason to check whether the section still
  earns the ones it has.
- **Depth lives in `docs/<subject>.md`, linked once from the section it belongs to.** One
  file per subject, named after it in snake_case, written when an explanation outgrows
  the README and not before. Length is free there — that is what the split buys.

## README generation

- **A package's `README.md` is generated, never edited by hand.** The package's
  `.blueprint.md` (`packages/<name>/.blueprint.md`) assembles it from `{{ load:... }}`
  lines; change the source file, then run `bun run generate:readme` and commit the
  regenerated `README.md` with it. Only the root `README.md` is written by hand.
- **A doc loaded into the README lives in its package's `.docs/`, never in `docs/`.**
  Name it `<n>-<subject>.md` in kebab-case, `<n>` being its place in the load order, and
  renumber the files after it when one is inserted. `docs/` holds only what the README links to.
- **A new doc meant for the README gets its `{{ load:... }}` line in `.blueprint.md`** in
  the same change, placed where the reader needs it. A loaded file starts at `##` and
  nests below it, like the files in `.docs/`.
- **Write package facts as variables, never as literals:** `{{ pkg.name }}`,
  `{{ pkg.version }}`, `{{ pkg.description }}`, or any other `{{ pkg.<field> }}` of
  the package's `package.json`. A literal goes stale on the next rename or release; the
  variable is filled in at generation.
- **The other package's facts are variables too:** `{{ siblings.<package>.name }}` and
  `{{ siblings.<package>.homepage }}`, declared under `siblings` in `.blueprint.json`
  and kept equal to that package's `package.json`.

## Commits

- **One concern per commit.** A new command, a change to how an existing one behaves and a
  rename are three commits however small each is: a commit is what gets reverted, bisected
  and read back months later, and a mixed one leaves the reader to separate what the author
  did not.
- **A rename or a move is its own commit, with nothing else in it.** Git then reports it as
  a rename rather than a rewrite, and the commit that changes behaviour stays a diff worth
  reading.
- **Documentation travels with the change it describes, in that same commit.** The
  `Documentation` rule above is not an exception to this one, it is what makes a commit
  whole.
- **Order them so every commit leaves the repository working.** A rename landing after the
  commit that already used the new path, or a command registered before the file that runs
  it, is a history nobody can bisect.

## External protos

- **A new external import is unfinished until `external_proto` holds it.** Adding a
  `Proto3ImportedType` with an `importPath` not yet listed in `EXTERNAL_PROTOS`
  (`dev/external_proto/update.sh`), or a bump of one already there, means adding that file
  and every file it imports to the manifest, pinned to a tag or a commit sha, then
  running `update-external-protos` from the dev shell in the same change.
- **Never edit `external_proto/proto/`, `external.binpb` or
  `packages/zod-grpc/src/proto3_protoset/assets/external_descriptor_set.ts` by hand.**
  All three are the script's output, and an edit there is lost on the next run.

## README examples

- **A README example and its case in its package's
  `src/usage/helpers/tests/readme_cases.ts` change together.** Each example in a
  package's `.docs/` with a `**Result:**` block has a `ReadmeCase`
  named after its heading (Quick Start reuses `Basic`), with the same schemas and the
  same raw file: adding, editing or removing one means doing the same to the other in
  that change, then regenerating `README.md`.
- **A `**Result:**` block is the case's generated `.proto`, copied verbatim.** When a
  change moves the generated output, the snapshot and every `**Result:**` block showing
  it are updated in the same commit; a snapshot updated alone leaves the README lying.
- **`zod-grpc`'s `readme_cases.ts` holds a copy of every `zod-to-proto` case**, beside its
  own, so its runtime tests cover them all: a case added, edited or removed in
  `zod-to-proto` is changed in the copy in that same change.
- **A new case carries at least one message or call sample**, or the codec tests it
  feeds assert nothing and fail.

## Examples

- **`examples/` follows the README.** A change to a package's `.docs/` that alters how
  an API is used — a new entry point, a renamed option, a call replaced by another — is
  unfinished until every example using that API is written the new way, in the same
  commit.
- **Grep `examples/` for the call the README stopped showing**, then run
  `bun run typecheck` from the root, which covers the examples too.

## Changesets

- **A change a package's users can see is unfinished until `.changeset/` holds a
  changeset for it**, committed with that change. Write the file by hand, since
  `bun run changeset` is interactive: a kebab-case name saying what changed, a front
  matter naming each package the change concerns with its bump, then the summary as
  it should read in that package's `CHANGELOG.md`.
- **Below 1.0, a breaking change is a `minor` whose summary starts with
  `**Breaking:**`**, a feature is a `minor`, and a fix is a `patch`. A change that
  alters what an existing schema produces or accepts is breaking, even if it fixes a
  bug. Tests, tooling and docs that do not ship get no changeset.
- **Never run `bun run release`.** It pushes, publishes to npm and creates GitHub
  releases: releasing is the operator's call.
