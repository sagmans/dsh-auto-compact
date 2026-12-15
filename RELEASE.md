# Release Policy

Applies to maintainers. Current release owner: repository owner
([`LICENSE`](LICENSE)).

## Versioning

[SemVer](https://semver.org). While at 0.x, minor bumps may contain breaking
changes; patch bumps are fixes only. The git tag (`vX.Y.Z`) and `package.json`
`version` must always match. The tag workflow fails before publish when they do
not.

## Harness matrix

This plugin mounts no harness package of its own: its peers range over the whole
supported line so a profile resolves the harness copy it already runs rather
than a second framework instance, and its dev tree compiles against one release.
`dsh.compatibility.dsh` is that range and `dsh.compatibility.dshReleases` names
the releases that passed the gates. `pnpm run matrix` (`node
tools/harness-matrix.mjs`) checks the matrix offline — the range is spelled as
`>=lower <upper-0` alternatives, every verified release lies inside it under
both readers below, every harness peer declares the range, the harness
`devDependencies` name exactly one verified release, and any mounted package or
aliased install names a verified release — and `pnpm run check` runs it on every
change.
The `pre-push` hook runs the same tool with `--check-registry` on every push and
blocks the push when `@deepseek-ai/dsh@latest` is not a verified release and has
left the release-age window. Inside the window the release cannot install, so
the tool only prints the time the bump is due. No hosted workflow runs this
check: all checks run locally behind the hooks.

The range has two readers, and it must satisfy both:

- **npm peer resolution.** npm resolves a prerelease only through a range
  comparator naming its own `X.Y.Z` tuple, so one span such as `>=0.1.5-rc.1
  <0.3.0` reaches `0.1.5-rc.3` and never `0.2.0-rc.2`; a host on that line then
  resolves a second framework copy beside its own. So each line gets an
  alternative of its own, joined by `||`: `>=0.1.5-rc.1 <0.1.6-0 || >=0.1.6-0
  <0.1.7-0 || >=0.1.7-0 <0.2.0-0 || >=0.2.0-0 <0.2.1-0 || >=0.2.1-0 <0.2.2-0
  || >=0.2.2-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0`.
- **The dsh plugin gate.** The harness reads the same peers with
  `includePrerelease` before it mounts the plugin, and that reading admits
  prereleases anywhere inside a range. A bare `<0.3.0` admits `0.3.0-rc.1`
  there, so every upper bound ends at `-0`.

A package mounted from `dependencies` answers to the same strict rule: a row
that serves one line names that release, and an aliased install names one, the
way the harness's own bundles pin.

That blocked push is the matrix bump, and it is a release-sized change:

1. Run `pnpm run matrix -- --check-registry` to read the release the harness now
   serves as `latest`.
2. Add it to `dsh.compatibility.dshReleases` and raise the harness
   `devDependencies` to it; the peers stay on `dsh.compatibility.dsh`. When the
   release is a prerelease of an `X.Y.Z` tuple the range has no alternative for,
   split the last alternative at `X.Y.Z-0` in both the range and the peers, so
   npm resolves the host's own copy.
3. `pnpm install`, then run every gate in
   [Gates](#gates--all-required-before-tagging). The harness preview lines
   publish their runtime plugins inside the release-age window this repository
   quarantines in [`pnpm-workspace.yaml`](pnpm-workspace.yaml), so a new line
   needs `minimumReleaseAgeExclude` entries before a lockfile can resolve at
   all. Name each lockfile entry still inside the window by its exact
   `name@version`, never a name pattern or a scope, so no later release inherits
   the exemption. Record in the file when the youngest entry leaves the window,
   and drop the whole list after that.
4. Dogfood the new release before it ships: install the packed candidate into a
   cloned home's profile and cross a compaction trigger there, per
   [README](README.md#verification). Unit tests do not prove the engine takes
   over a real profile's service slot.
5. Land the bump on `main`.

## Gates — all required before tagging

1. Candidate lands on `main` as a signed push.
2. `pre-push` passed on the exact pushed SHA.
3. Locally on that SHA: `pnpm typecheck`, `pnpm test`, `pnpm run build`, `pnpm
   run test:build`, `pnpm test:release`, `npm audit signatures`, `pnpm audit
   --audit-level high`, `node tools/pack-smoke.mjs`, and `node
   tools/harness-matrix.mjs`.
4. Dogfooding: install the packed candidate into a cloned home's plugin profile
   running a verified harness release and drive a real session at a budget small
   enough to cross. Confirm the shipped row is gone, that `auto-compact` is the
   profile's only compaction service, and that the session log records
   `compaction/start` at the derived trigger. Unit tests do not prove the engine
   takes over a real profile's service slot or that the trigger moves.
5. README accuracy pass: every documented command, profile path, and
   configuration reference still behaves as written.
6. A published npm version is immutable. A broken release is forward-fixed,
   never unpublished (see [Rollback](#rollback)).

## Release identity and authority

Static identity lives in [`scripts/npm/target.env`](scripts/npm/target.env).
Load it before every helper action:

```sh
set -a; . scripts/npm/target.env; set +a
```

Per-release values are exported for one release only and are never stored in the
repository: `PKG_VERSION`, `SOURCE_SHA`, `ARTIFACT`, `ARTIFACT_INTEGRITY`.

The helper is [`scripts/npm/release.py`](scripts/npm/release.py); [`pnpm
test:release`](tests/release) exercises its guards through synthetic CLIs, and
CI runs that suite on every change. No helper action writes to npm or GitHub
without its own `CONFIRM=<action>` value. `DRY_RUN=1` prints the exact mutation
instead of running it. Reading this policy, passing preflight, or exporting a
variable is not approval.

The helper rejects a redirected registry before it acts: it reads the effective
`registry` and `@sagmans:registry` configuration and fails closed unless both
resolve to `https://registry.npmjs.org/`. The trust commands refuse unknown
flags, so that check replaces pinning the scoped key on the command line.

Trust reads need an interactive terminal. npm starts its browser two-factor
approval only when stdin and stdout are terminals, so the helper gives those
reads a pseudo-terminal and mirrors the approval URL to stderr; approve it in a
browser when the helper pauses.

Prerequisites: uv with a managed Python 3.11 or newer, npm 11.15.0 or newer, authenticated
`npm` and `gh` CLIs, repository administration access, and a clean checkout.

## First publication (`v0.1.0` only)

npm requires a package to exist before trusted publishing can be configured, so
the `v0.1.0` tag verifies but skips the publish job in
[`release.yml`](.github/workflows/release.yml). The release owner publishes that
version by hand from a clean checkout of the exact signed tag. Keep the reviewed
artefact outside the checkout and unchanged until publication completes.

```sh
set -a; . scripts/npm/target.env; set +a
export PKG_VERSION='0.1.0'
export SOURCE_SHA="$(git rev-parse HEAD)"
export ARTIFACT_DIR='/tmp/dsh-auto-compact-release'
mkdir -p "${ARTIFACT_DIR}"
# npm, not pnpm: the helper compares the packed manifest with the checkout
# byte-for-byte, and only npm's tarball embeds the manifest unchanged.
npm pack --pack-destination "${ARTIFACT_DIR}"
export ARTIFACT="${ARTIFACT_DIR}/sagmans-dsh-auto-compact-${PKG_VERSION}.tgz"
export ARTIFACT_INTEGRITY="sha512-$(openssl dgst -sha512 -binary "${ARTIFACT}" | openssl base64 -A)"
```

Review the packed inventory and confirm the artefact came from the reviewed SHA.
Then preview and publish:

```sh
DRY_RUN=1 uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py preflight
DRY_RUN=1 uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py bootstrap-publish
CONFIRM=bootstrap-publish uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py bootstrap-publish
```

`bootstrap-publish` refuses an existing package, publishes the reviewed tarball
with lifecycle scripts disabled, and verifies the delivered integrity. Local
publication cannot generate provenance; provenance begins with the OIDC releases
that follow. The registry can take minutes to serve a version it has already
accepted — observed at about six minutes for the tarball — so the helper repeats
a read that did not complete, then reports; a read that answered with the wrong
identity is not repeated, and a publication is never retried. If the result is
ambiguous, inspect the registry before any retry.

## Recurring release controls (once, after the bootstrap)

Each remote action needs its own approval. Preview first, then confirm:

```sh
DRY_RUN=1 uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py setup-github-release
CONFIRM=setup-github-release uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py setup-github-release

DRY_RUN=1 uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py configure-trust
CONFIRM=configure-trust uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py configure-trust

DRY_RUN=1 uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py harden-publishing
CONFIRM=harden-publishing uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py harden-publishing
```

- `setup-github-release` creates the `npm-release` environment, limited to `v*`
  tags and without required reviewers, and an admin-only `v*` tag ruleset. The
  ruleset is the release approval: only an admin can push a `v*` tag, and that
  push publishes. The helper refuses to overwrite conflicting existing controls,
  and it reports any extra environment rule, such as a required reviewer, as a
  conflict. GitHub drops role-based bypass actors when a repository changes
  owner, which leaves tag creation closed even to the release owner, so after a
  move confirm the ruleset still admits a human before tagging.
- `configure-trust` binds publication to this repository's `release.yml` on the
  `npm-release` environment. The registry answers a publish grant with stage
  publish included, so that pair is the accepted configuration; a stage-only
  grant carries no publish authority and is refused, as is any conflicting
  existing trust.
- `harden-publishing` requires two-factor authentication for publication and
  disallows traditional tokens, so the OIDC flow is the only publish path.
  Confirm the package settings on npmjs.com afterwards; the helper does not
  claim MFA readback.

Then verify identity, integrity, public access, and the exact trust. The trust
read asks for browser approval, so run it from an interactive terminal:

```sh
DRY_RUN=1 uv run --no-project --python-preference only-managed python \
  scripts/npm/release.py verify
uv run --no-project --python-preference only-managed python scripts/npm/release.py verify
```

## Tagging a release

Draft the GitHub release notes against the candidate SHA before tagging. Tag
creation for `v*` is restricted to repository admins by the ruleset above.

```sh
git tag -s -a "v${PKG_VERSION}" -m "v${PKG_VERSION}" <candidate-sha>
git push origin "v${PKG_VERSION}"
```

The tag push is the release approval. The admin-only tag ruleset lets only an
admin push a `v*` tag, so do not push the tag until the release is approved. The
push runs `release.yml`: it re-verifies the candidate, then the publish job
publishes automatically through OIDC trusted publishing with automatic
provenance. The `npm-release` environment has no required reviewer, so no manual
approval step follows. Create the GitHub release from the tag using the drafted
notes after publication succeeds.

## Rollback

- **Bad tag or release:** keep the signed tag, source SHA, and GitHub release
  record intact. npm versions are immutable, and deleting references breaks the
  source chain. Deprecate instead, mark the GitHub release as broken, and ship a
  patch release:

  ```sh
  npm deprecate "@sagmans/dsh-auto-compact@<version>" "<reason>; use @sagmans/dsh-auto-compact@<replacement> instead"
  ```

- **Bad route behaviour:** patch release; never disable a running profile or
  rewrite a user's stored conversations or credentials.
- **Manual publish gate needed again:** add a required reviewer to the
  `npm-release` environment in the repository settings. The publish job then
  waits for that reviewer after each tag push. `setup-github-release` reports
  the reviewer as a conflict until this policy and the helper change back.
- **Broken trust configuration:** fix it with `configure-trust` after inspecting
  `npm trust list`; revoking credentials or changing account security needs
  separate approval.
