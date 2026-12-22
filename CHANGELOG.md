# Changelog

All notable changes to `@sagmans/dsh-auto-compact` are recorded in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html) with
the 0.x caveat [RELEASE.md](RELEASE.md) states: while at 0.x a minor bump may
carry a breaking change, and a patch carries only fixes.

## [Unreleased]

## [0.4.1] - 2026-12-22

### Compatibility

- Verified against DeepSeek Harness `0.3.0-rc.4`, the release the registry
  serves as `latest`, while keeping earlier verified lines including
  `0.2.2-rc.5` and `0.3.0-rc.2`. Moved harness `devDependencies` to `0.3.0-rc.4`
  with `cordis` `4.2.1` and `schemastery` `3.20.1`.

### Security

- The tag release workflow and `mise.toml` move to Node `24.24.0` for the
  December 2026 LTS security release; the runtime baseline note in `README.md`
  updates to match.
- Development installs temporarily exempt the exact versions of DeepSeek Harness
  `0.3.0-rc.4` and its locked dependencies (379 packages) from the seven-day
  release-age window, with the owner's approval. Remove the waiver on or after
  `2026-12-24 12:21 UTC`, when the youngest entry
  (`@deepseek-ai/dsh-client-ui-tool@0.3.0-rc.4`) clears the window.

## [0.4.0] - 2026-12-16

### Compatibility

- Verified against DeepSeek Harness `0.3.0-rc.2`, the release the registry
  serves as `latest`, while retaining compatibility with earlier verified lines
  including `0.2.2-rc.5`. Added the `>=0.3.0-0 <0.4.0-0` range alternative to
  `dsh.compatibility.dsh` and the harness peers, widened the `cordis` and
  `schemastery` peers to `>=4.0.2 <4.3.0-0` and `>=3.18.2 <3.21.0-0`, and moved
  harness `devDependencies` to `0.3.0-rc.2` with `cordis` `4.2.0` and
  `schemastery` `3.20.0`. Updated pressure budgeting to honor `0.3.0` completion
  reservations (`maxTokens` / `defaultMaxTokens`), `headroomTokens`, and
  pre-step model-switch compaction while keeping `0.2.x` behavior unchanged, and
  updated integration test harnesses for `SessionData` construction and
  `sessionProjections` registration.

### Security

- The tag release workflow moves to Node `24.22.3` and `uv` `0.13.8`, matching
  `mise.toml`.
- Development installs lift `@modelcontextprotocol/server` (`<2.3.0` to `^2.3.1`)
  and `tar` (`>=7.0.0 <8.0.2` to `^8.0.2`) through scoped `pnpm-workspace.yaml`
  overrides to resolve transitive advisories in the `0.3.0-rc.2` development
  graph, and temporarily exempt the exact versions of DeepSeek Harness
  `0.3.0-rc.2` and its locked dependencies (389 packages) from the seven-day
  release-age window, with the owner's approval. Remove the
  `@earendil-works/pi-{ai,schema,telemetry}@1.9.0` entries on or after
  `2026-12-16 21:06 UTC` and the remaining waiver on or after
  `2026-12-21 08:57 UTC`, when the youngest entry
  (`@deepseek-ai/dsh-web-app@0.3.0-rc.2`) clears the window.
- Raised and retained the development lockfile floor for `cross-spawn` at
  `^7.1.2` (`>=7.0.0 <7.1.2`) for `GHSA-ghv9-86vm-4v8m` (`CVE-2026-137199`),
  `GHSA-m6qr-m48x-3xhh`, and `GHSA-w3gc-668g-rf8f`; its temporary release-age
  waiver cleared the seven-day window on `2026-12-06` and was retired.
- Retired the temporary release-age waiver for `0.2.2-rc.5` and its
  dependencies after every exempt version cleared the seven-day window.

## [0.3.1] - 2026-11-21

### Fixed

- The tag release workflow installs its pinned managed Python before the
  release checks run. The repository forbids implicit interpreter downloads, so
  a fresh runner had none, and the `0.3.0` run stopped before publishing.

## [0.3.0] - 2026-11-20

Not published: the release workflow could not find its managed Python.
Its changes ship in 0.3.1; the signed tag remains unchanged.

### Fixed

- Release-helper checks require uv-managed Python, including when the shell
  environment does not provide the usual Python path.

### Compatibility

- Verified against DeepSeek Harness `0.2.2-rc.5` (and `0.2.2-rc.1`). The
  `0.2.2` line moves the framework to cordis `4.1.0` and schemastery `3.19.0`,
  so the harness `devDependencies` compile against it and the two toolchain
  peers widen to `>=4.0.2 <4.2.0-0` and `>=3.18.2 <3.20.0-0`. A profile on the
  older line still resolves the framework copy it already runs.
- The supported range gains an alternative for the `0.2.2` tuple. npm resolves a
  prerelease only through a bound that names its own tuple, so the former single
  `>=0.2.1-0 <0.3.0-0` alternative would refuse `0.2.2-rc.1` and make the
  profile resolve a second framework copy beside its own.
- The harness registry check moves from a scheduled hosted workflow to the
  `pre-push` hook. A push is blocked when `@deepseek-ai/dsh@latest` is not a
  verified release and has left the release-age window, so no unverified harness
  line goes unnoticed. All checks now run locally behind the hooks. The published
  package is unchanged.

- Verified against DeepSeek Harness `0.2.1-rc.2`, `0.2.1-rc.3`, and
  `0.2.1-rc.5`. The harness `devDependencies` compile against `0.2.1-rc.5`,
  which ships the same cordis `4.0.5` and schemastery `3.18.5` as the two
  earlier releases. The supported range already admits `0.2.1-rc.5`, so it and
  the peers do not change. The published package is unchanged.
- The supported line keeps its span, from `0.1.5-rc.1` up to `0.3.0`, but is now
  spelled as one alternative per line, each bounded at `-0`. npm refused the
  `0.1.7`, `0.2.0`, and `0.2.1` prerelease hosts under the single
  `>=0.1.5-rc.1 <0.3.0` span and resolved a second framework copy. The harness
  also read that bare `<0.3.0` as admitting `0.3.0` release candidates.
- The matrix guard rejects a range either reader would misread, so a later bump
  cannot bring the gap back.
- The cordis and schemastery peers stop below their next minor:
  `>=4.0.2 <4.1.0-0` and `>=3.18.2 <3.19.0-0`. The caret ranges also admitted
  `4.1` and `3.19`, which no verified harness ships.

### Changed

- Pin repository tooling in `mise.toml`, `packageManager`, and
  `pyproject.toml`/`uv.lock`, enforce fail-closed Python (`ruff` format/lint,
  `mypy`) and shell (`shellcheck`, `shfmt`) checks across `pre-commit` and
  `pnpm run check`, verify tool floors before `pre-push` dependency install,
  and force online `pnpm audit` at `pre-push`. The published package is
  unchanged.
- The matrix guard reads as named rules instead of one module script, and no
  branch returns a conditional. The complexity gate measured a returned
  conditional and the module's top-level statements as one function, so the
  guard reported 264 lines where its longest rule now holds 31. Its messages,
  exit codes and flags are unchanged, and so is the published package.
- The pre-push hook now stops a step that hangs. Network reads, installs, test
  suites, builds and daemon calls each run under a limit. At the limit, the push
  fails and names the step and the elapsed time. The limits are constants at the
  top of each check.
- Development checks lint and format the code with Biome `2.6.3`: the pre-commit
  hook checks the staged files, and `pnpm run check` checks the whole tree on
  every push. The code was reformatted once to the existing style. The published
  modules behave the same.
- Every release now waits out the one-week release-age window. The temporary
  exemptions for the 0.2.1-rc.2 harness set, its framework releases, pi-ai
  `1.3.0`, and `fast-uri` `3.1.9` are removed, because each entry has aged past
  the window. The published package is unchanged.
- Development tooling moves to `@types/node` 26.6.5 and `tsx` 4.23.15. The
  published package is unchanged.
- Development builds use TypeScript 7.0.2. The published modules behave the
  same; the compiler now writes rewritten relative import paths with single
  quotes.
- A signed `v*` tag push by a repository admin now publishes automatically
  through npm OIDC trusted publishing. The admin-only tag ruleset makes that
  push the release approval, so the `npm-release` environment has no required
  reviewer. The GitHub setup helper creates and accepts that environment, and
  reports a re-added reviewer as a conflict. Its `REVIEWER` setting is now
  `RELEASE_OWNER`, because the account remains a direct bypass actor on the tag
  ruleset.
- `AGENTS.md` states the trunk-based delivery flow: changes land by a signed
  push to `main`, not through a pull request.
- `README.md` states the trunk-based delivery flow: changes land by a signed
  push to `main`, not through a pull request.
- `RELEASE.md` states the trunk-based delivery flow: a harness matrix bump lands
  on `main`, `pre-push` is the gate on the pushed commit, and the release tag
  goes on the candidate commit.
- Dependency updates are maintained by hand on `main`; the automated update PR
  configuration is retired. Security alerts stay enabled for manual triage.

### Security

- Added a temporary release-age waiver of exact `name@version` entries for the
  `0.2.2-rc.5` harness tree, which the owner approved. The youngest entry is
  `@deepseek-ai/dsh-web-app@0.2.2-rc.5` (published 2026-11-18 13:20 UTC).
  Remove the whole list on or after 2026-11-25 13:21 UTC.
- Retired the temporary release-age waiver for `0.2.2-rc.1` and its
  dependencies after every exempt version cleared the seven-day window.

- The release workflow no longer restores a dependency cache. A cache that
  another run could write must not feed the artefact a tag publishes. The
  published package is unchanged.

- Development installs resolve `@modelcontextprotocol/client` `2.3.1`, `fflate`
  `0.8.3`, and `fast-uri` `3.1.8` through scoped `pnpm-workspace.yaml`
  overrides, clearing GHSA-6prh-2h8m-c8cw (HTTP transports and OAuth requests
  followed cross-origin redirects and re-sent custom headers and request
  bodies), GHSA-px8p-9vwx-vf98 (a malformed ZIP64 archive sends `unzipSync` into
  an infinite loop), and GHSA-hrr3-gc8f-f4qj (a percent-encoded host escapes
  case normalization). The published package is unchanged.
- Development installs resolve `zod` `4.6.7`, `undici` `8.12.2`, and `fast-uri`
  `3.1.9` through scoped `pnpm-workspace.yaml` overrides, clearing
  GHSA-mrhx-c7xc-m3w5 (oversized constrained collections exhaust memory during
  validation), GHSA-xjj6-f33q-929c, GHSA-4qv8-2p9j-2685, and GHSA-f72v-6w45-q472
  (denial of service through stacked content encodings or an unbounded
  EventSource buffer, and an integrity-check bypass), and GHSA-333x-w4r6-6crp,
  GHSA-w74x-v6f9-j3xg, GHSA-wjr9-j795-jxcr, and GHSA-xhq7-xmqj-769h (scheme
  injection, scheme spoofing, host confusion, and path equivalence in URI
  handling). The harness pins `zod` `4.4.3` and `undici` `8.11.2` exactly, so
  the overrides move them up a minor within the same major. `fast-uri` `3.1.9`
  is exempt from the release-age window until it ages out. The published package
  is unchanged.
- The daily harness-matrix job and both release jobs run on Node.js `24.22.1`
  (was the runner's floating `24`), the 24.x security release that fixes
  CVE-2026-111497 (Brotli decoder out-of-bounds write) and CVE-2026-105483 and
  CVE-2026-106069 (TLS hostname check bypass). An exact pin means the release
  can no longer verify or publish on an unpatched cached runtime. Checks and
  tests pass on `24.22.1`. The published package is unchanged.

## [0.2.1] - 2026-10-14

### Compatibility

- Support Node.js 22, 24 and 26: `engines.node` is now `>=22.19.0` (was
  `^24.0.0`, which warned on Node 22 and 26), and typecheck plus tests pass on
  Node 22.19.0, 24.21.0 and 26.11.1. Development types move to `@types/node`
  26.6.4.

### Security

- Development installs resolve patched transitive dependencies through scoped
  `pnpm-workspace.yaml` overrides, clearing GHSA-6qxp-vccf-f47h
  (`@modelcontextprotocol/client`, `@modelcontextprotocol/sdk`),
  GHSA-jqcg-44mw-7w3h (`proxy-addr`), GHSA-ch52-4w7c-c8xp
  (`http-cache-semantics`), and GHSA-wq5f-xc86-pv6w (`sharp`) from the audit
  gate. The published package is unchanged.

### Changed

- Dependabot now proposes weekly updates for the SHA-pinned GitHub Actions, so
  CI pins keep receiving security fixes without manual tracking.
- Agent guidance now requires signed version tags, matching GitHub releases,
  publication approval, and npm readback so published versions keep a complete
  source and release record without accidental republication.

## [0.2.0] - 2026-09-30

### Added

- `pnpm run matrix` guards the harness matrix offline, and a scheduled
  [`harness-matrix.yml`](.github/workflows/harness-matrix.yml) reads the
  registry's `latest`. The plugin mounts no harness package, so the rules it
  enforces are the ones this package actually declares: every harness peer
  carries the compatible range, the harness `devDependencies` name exactly one
  verified release, and any mounted package or aliased install names a verified
  release — npm reaches a prerelease only through a range comparator naming that
  exact `X.Y.Z` tuple, so no single range spans two prerelease lines and a row
  serving a newer line has to name it.

### Changed

- The supported harness line is `>=0.1.5-rc.1 <0.3.0`, and
  `dsh.compatibility.dshReleases` names the releases that passed the gates:
  `0.1.5-rc.2`, `0.1.5-rc.3`, `0.1.7-rc.2`, and `0.2.0-rc.2`. The former
  `<0.1.6` ceiling was the one side out of step with the range's own intent: the
  harness refuses to install a plugin whose peers do not cover the running
  release, so a profile on `0.1.5-rc.3` or `0.1.7-rc.2` was told the plugin is
  incompatible and offered only a per-version risk exemption. The engine itself
  needed no change for either line: the 0.1.7 line keeps the same
  `compaction-basic` engine API, so the absolute budget binds there the way it
  does on 0.1.5.
- The range now covers the 0.2.0 line, whose prerelease the harness admits
  because it evaluates peers with `includePrerelease`; `0.2.0-rc.2` passed the
  gates and a dogfood on the published 0.2.0-rc.2 CLI. The harness
  `devDependencies` compile against `0.2.0-rc.2`, the one release npm resolves
  for that line here: npm reaches a prerelease only through a comparator naming
  its exact tuple, so neither this package's range nor a peer can pull it in.
  Every harness peer keeps the width of `dsh.compatibility.dsh` so a consumer
  resolves the framework copy its profile already runs.

### Fixed

- The release helper answers npm 12's metadata shape and npm's browser prompt,
  so every OTP-gated action works on a setup [RELEASE.md](RELEASE.md) calls
  supported. A version-qualified view answers with a one-element list on npm 12
  where npm 11 answers with the object itself, and the metadata check demanded
  an object: a supported npm was refused outright, and the failure read as
  corrupt registry data rather than a shape difference. The PTY that carries
  npm's authentication URL was opened and never written to, while npm prints
  that URL and then waits for a keypress before it polls for approval, so the
  read stalled until the window closed and the operator was never asked. The
  helper and its guards are shared with the sibling plugin packages, so this
  carries the same fix they do rather than a second implementation that would
  drift from them.

[Unreleased]: https://github.com/sagmans/dsh-auto-compact/compare/v0.4.1...HEAD
[0.4.1]: https://github.com/sagmans/dsh-auto-compact/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/sagmans/dsh-auto-compact/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/sagmans/dsh-auto-compact/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/sagmans/dsh-auto-compact/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/sagmans/dsh-auto-compact/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/sagmans/dsh-auto-compact/compare/v0.1.0...v0.2.0
