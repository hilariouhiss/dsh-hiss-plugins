# Proposal

## Why

The bundle ships five top-level rows, four per-feature switches and a custom toggle page, and its runtime skills are verbatim third-party copies that can only be updated by re-copying whole directories. Fusing everything into one always-on plugin named `dsh-hiss-work` removes the switch surface, and turning the skills into first-party versions derived from in-repo upstream baselines makes following an upstream release a one-command rebase instead of a manual re-copy.

## What Changes

- **BREAKING** Rename the package and its directory from `dsh-hiss-plugins` to `dsh-hiss-work`, bump to `6.0.0`, and replace the five rows in `cordis.patch.yml` with one top-level row `dsh-hiss-work`. Remove the `./gitbash`, `./ponytail`, `./extend`, `./workflow` subpath exports and their icon exports.
- **BREAKING** Make every feature always on inside that one row: git-bash (its own shell realm created at runtime), the unified workflow (policy, skills, `/openspec`, legacy project-skill migration), ponytail, the extension commands and automatic skills, bundled CodeGraph MCP, Subagent profiles and combined reporting, rules, the settings route, and project initialization.
- **BREAKING** Remove the custom Plugins-page tab that switched the four features. Keep the Settings page (initialization mode, Subagents, global and project rules) under the `dsh-hiss-work` label.
- **BREAKING** Reduce `/workflow` to `status` and `migrate [--apply]`; `on` and `off` no longer exist because the workflow cannot be switched off.
- **BREAKING** Rename every plugin-owned identifier and path, reading legacy locations when the new ones are absent: `~/.dsh/hiss-work.json`, `~/.dsh/hiss-work-rules.json`, `/hiss-work/settings`, `.dsh-hiss-work/migration-backup/`, the prompt-section names, effect labels, log prefixes, and the locale namespace.
- Register first-party runtime skills under `lib/skills/`, each derived from a verbatim upstream baseline kept under `upstream/<source>/<name>/` that is never registered at runtime. `upstream.lock.json` records the base and derived hashes per skill, and `sync-upstream` refreshes a baseline and reports exactly which derived skills need porting.
- **BREAKING** Remove the vendored `@fission-ai/openspec` package tree and implement the OpenSpec CLI inside this package as first-party code with no third-party dependencies. It keeps the on-disk `openspec/` contract and the JSON shapes the workflow relies on, and implements the command set the plugin's skills use: `init`, `context`, `list`, `show`, `status`, `instructions`, `new change`, `validate`, `archive`, and `sync specs`. Commands the skills do not need (stores, worksets, lifecycle hooks, presets, feedback, dashboards, config profiles) are not implemented, and the derived OpenSpec skills no longer reference them.
- Keep `@colbymchenry/codegraph@1.6.7` as the only third-party package dependency.
- Update repository scripts, workspace and lockfile, CI tag comments, tests, READMEs, `AGENTS.md`, `CHANGELOG.md`, `LICENSE`, and the generated third-party notices for the new name and layout.

## Capabilities

### New Capabilities

- `plugin-packaging`: the published package identity, its single loader row and export surface, its dependency policy, and the in-repo upstream baselines with their sync contract.
- `openspec-cli`: the first-party OpenSpec command line the plugin ships — its command surface, the on-disk contract it reads and writes, its answers and errors, and its independence from third-party packages.
- `plugin-features`: which commands, skills, prompt sections, realms and host integrations the single plugin registers, how it degrades when an optional host service is missing, and the `/workflow` grammar.
- `plugin-skill-pack`: the first-party runtime skills derived from upstream baselines, the delta rules each source follows, and how an upstream update is followed.
- `plugin-settings`: the plugin settings page and route, the persisted settings document with its legacy fallback, and the project paths the plugin owns.

### Modified Capabilities

- `plugin-rules`: the settings page id, the rules store file, and the system-prompt section names change with the plugin rename.

## Impact

- `dsh-hiss-plugins/` becomes `dsh-hiss-work/`; `package.json`, `cordis.patch.yml`, `lib/index.js`, `lib/client.js`, `lib/setup/*`, `lib/workflow/*`, `lib/ponytail/*`, `lib/extend/*`, `lib/gitbash/*`, `lib/codegraph/*`, `lib/subagents/*`, `locale/*.json`, and every test file.
- New `upstream/` tree and `lib/skills/` tree; `upstream.lock.json`, `THIRD_PARTY_NOTICES.md`, and the `NOTICE` files move with them.
- `vendor/openspec/` is deleted; new `bin/openspec.js` and `lib/openspec/` hold the first-party CLI, and `scripts/sync-upstream.mjs` no longer imports or installs the third-party CLI at runtime or at sync time for anything but extracting upstream skill baselines in a temporary directory.
- Repository root: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `scripts/sync-upstream.mjs`, `scripts/smoke-profile.mjs`, `scripts/resolve-tag.test.mjs`, `.github/workflows/publish.yml`, `README.md`, `AGENTS.md`.
- Installed profiles: the old bundle `dsh-hiss-plugins` must be removed and `dsh-hiss-work` installed; old row overrides no longer address an entry; legacy `~/.dsh/hiss-plugins.json` and `~/.dsh/hiss-rules.json` are read when the new files are absent and are never rewritten.
- This repository's own `openspec/` tree keeps working unchanged: the first-party CLI reads the existing changes, specs, deltas and archive layout.
- No host package and no CodeGraph behavior changes.
