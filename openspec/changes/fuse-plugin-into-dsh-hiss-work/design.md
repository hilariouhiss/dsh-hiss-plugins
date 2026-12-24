# Design

## Context

See `proposal.md` for motivation. Current shape that constrains the approach:

- `cordis.patch.yml` inserts five top-level rows. The git-bash row owns a loader-level realm (`isolate: { shell: true, settings: true }`) so its executor and the host `bash` tool resolve each other without touching the host's root `shell`.
- Each feature module (`lib/{gitbash,workflow,ponytail,extend}/index.js`) is a Cordis plugin with its own `inject` list. `lib/index.js` is the carrier that mounts setup, Subagent defaults, `/workflow` control and CodeGraph.
- `lib/workflow/link.js` is an in-process registry that lets extend detect a live workflow row; setup uses the same signal to decide whether OpenSpec may initialize.
- `lib/client.js` contributes two surfaces: the Plugins-page tab with one switch per feature row, and the Settings section.
- Skills: 10 Superpowers and 6 Ponytail skills are verbatim copies under `lib/`, 13 OpenSpec skills are generated from the vendored CLI's templates, and `simplify` is a code-built adaptation. `upstream.lock.json` pins the vendored CLI tree, the generated OpenSpec skill tree, and per-skill hashes for Superpowers.
- The vendored CLI (`vendor/openspec`, about 21 MB with its dependency closure) is run by the model through an absolute command line and by the background initializer. The 13 OpenSpec skills are tightly coupled to its surface: stores, worksets, lifecycle hooks, schemas, templates, dashboards and config profiles all appear in their text.
- The installed profile (`~/.dsh/profiles/desktop`) depends on `dsh-hiss-plugins@5.3.0`, has no overrides for the plugin's rows, and still holds `~/.dsh/hiss-plugins.json`, `~/.dsh/hiss-rules.json` and `~/.dsh/hiss-init/`.

## Goals / Non-Goals

**Goals:**

- One row, one package name, one always-on plugin; no per-feature switch surface.
- A rename that is mechanical everywhere, with read-only fallback to the legacy files so an upgraded profile keeps its settings, rules and Subagent profiles.
- First-party skills whose relationship to upstream is explicit and checkable: baseline bytes in the repo, derived bytes at runtime, hashes in the lock, one command to see what an upstream release changed.

**Non-Goals:**

- No change to the vendored OpenSpec CLI bytes, the CodeGraph integration, the Subagent implementation, the rules editors, or the initialization modes.
- No new abstraction layer for features: the existing modules stay, they are mounted from one entry instead of five rows.
- No automatic merge of upstream skill changes into derived skills.
- No rename of the repository root directory or the GitHub repository.

## Decisions

### 1. One top-level row; git-bash gets its realm from `ctx.isolate` instead of the patch

Loader `isolate` is an entry (row) option, so a single row cannot isolate one feature at patch level. Cordis exposes the same mechanism to plugins: `ctx.isolate(name, label)` returns a child context in which reads and writes of that service resolve in a new scope, and nothing falls back to the parent's instance. The fused plugin therefore creates `ctx.isolate("shell").isolate("settings")` at runtime and mounts the Git Bash executor and the host `bash` tool inside it, only on Windows and only after Git Bash resolves — the same condition the old row's `disabled` expression and `resolveGitBash()` guard expressed.

Alternative considered: keep a second top-level row for git-bash. Rejected because it leaves a switchable row and contradicts the single-row goal. If real-host verification shows the runtime realm does not bind the `bash` tool to Git Bash, the fallback is a second row `dsh-hiss-work-gitbash` with the old `isolate` option, and the single-row claim is dropped rather than the feature.

### 2. The row declares no required injections; every feature mounts through `ctx.inject`

The fused entry exports `inject = []` and mounts each feature inside `ctx.inject([...services], callback)` for the services that feature needs (`commands`, `skills`, `systemPrompt`, `workingDirectory`, `webServer`, `agents`/`shell`/`sandboxPolicy`, optional `mcpManager`). A profile missing an optional service loses only that contribution. The feature modules lose their `name`/`inject`/`apply` plugin shape and become plain `mountX(ctx)` functions.

### 3. Delete the workflow link; the workflow is unconditional

`lib/workflow/link.js` and `currentWorkflowLink()` exist only to detect a switched-off workflow row. With one always-on row, extend calls `commandPrompt()` from `lib/workflow/policy.js` directly, setup treats OpenSpec initialization as permitted, and the standalone `/fix` and `/feat` prompts keep only their automatic-skill use (the skill builders already share the stage bodies). The policy text loses its "workflow row inactive" branch.

### 4. `/workflow` keeps status and migration, loses the switch

`lib/workflow/control.js` drops its `pluginManager` dependency and the `on`/`off` branch; `status` reports the always-on state and any other input returns the usage line stating the workflow is always on. `migrate [--apply]` is unchanged apart from the backup directory name. The client keeps echoing `/workflow` runs and hiding the migration prompt.

### 5. Client: delete the tab, keep the settings page

`lib/client.js` loses `FEATURES`, `project`, `featureCard`, `HissPluginsTab`, the toggle helpers and the `remote.pluginManager` injection; it keeps the command echo, the hidden command prompt, the Settings section and its request helpers. The module id, locale namespace (`hissWork`), section id, label and route become `dsh-hiss-work` / `/hiss-work/settings`.

### 6. Rename map with read-only legacy fallback

| Old | New |
|---|---|
| package / directory `dsh-hiss-plugins` | `dsh-hiss-work` |
| five row ids | one row id `dsh-hiss-work` |
| `~/.dsh/hiss-plugins.json` | `~/.dsh/hiss-work.json` |
| `~/.dsh/hiss-rules.json` | `~/.dsh/hiss-work-rules.json` |
| `~/.dsh/hiss-init/` (init locks) | `~/.dsh/hiss-work-init/` |
| `/hiss-plugins/settings` | `/hiss-work/settings` |
| `.dsh-hiss-plugins/migration-backup/` | `.dsh-hiss-work/migration-backup/` |
| `hiss-rules:global`, `hiss-rules:project`, `hiss-init:guidance`, `workflow:adoption`, `ponytail:adoption`, `codegraph:guidance` | `hiss-work:rules-global`, `hiss-work:rules-project`, `hiss-work:init-guidance`, `hiss-work:workflow`, `hiss-work:ponytail`, `hiss-work:codegraph` |
| effect labels `hiss-plugins.*` | `hiss-work.*` |
| log prefix `dsh-hiss-plugins:` | `dsh-hiss-work:` |
| locale namespace `hissPlugins` | `hissWork` |

Settings and rules readers resolve the new path first and fall back to the legacy path only when the new file does not exist; writers only ever touch the new path. Nothing copies, rewrites or deletes a legacy file, and an existing `.dsh-hiss-plugins/` project directory is ignored. Renaming the prompt-section names keeps an old and a new copy of the plugin from colliding if both are loaded during a transition.

### 7. Skills: baselines under `upstream/`, derived files under `lib/skills/`

Layout:

- `upstream/superpowers/<name>/…` (10 skills), `upstream/ponytail/<name>/…` (6), `upstream/openspec/<name>/…` (13, generated from the vendored CLI templates). Verbatim, never registered, shipped so a sync can diff against them.
- `lib/skills/<name>/…` — the first-party versions the plugin registers. Same names, same method content, one delta rule set:
  - Superpowers: `superpowers:<skill>` references become the plugin's bare skill names; instructions that create or rely on `docs/superpowers` specs/plans or `.superpowers/` planning scratch route to the unified workflow instead; host-specific skill directories and marketplace steps become DSH equivalents; the product subject of `diagnosing-superpowers` becomes this plugin's skill pack and its repository.
  - Ponytail: host install, marketplace and update instructions become "bundled with dsh-hiss-work"; `/ponytail` level switching stays.
  - OpenSpec: the plugin runtime note with the CLI prefix stays runtime-generated, because the prefix contains the host's Node path and the installed package path; derived files must not hardcode a path. Branches about stores, worksets, lifecycle hooks, presets, feedback, dashboards and config profiles are removed; "if that skill is installed" conditions are dropped because all thirteen ship together; every remaining command example is one the first-party CLI implements; initialization permission points at the plugin's initialization guidance.
- `simplify` and the plugin-authored skills (`hiss-workflow`, the five planning-chain replacements, `hiss-fix`, `hiss-feat`, `hiss-review`, `hiss-init`) stay code-built and unchanged in name and invocation.

One `upstream/<source>/NOTICE.md` per source records upstream repository, version or commit, license, and the list of changes, replacing today's three notice files.

### 8. Lock and sync describe the ported state, not the latest baseline

`upstream.lock.json` records, per source, its pinned upstream revision plus, per skill, `base` (baseline hash the derived skill was ported to) and `derived` (hash of `lib/skills/<name>`).

- `sync-upstream --check` (offline) verifies, for every skill, that the baseline on disk still matches `base` and the derived tree matches `derived`. Any mismatch names the skill and exits non-zero.
- `sync-upstream <source> <ref>` refreshes the baseline files for one source inside a temporary directory and copies only skill files into `upstream/<source>/`. For `openspec` it downloads the pinned npm tarball and extracts the skill templates; no CLI code enters the package. It writes no skill hashes, and prints, per skill whose bytes changed, the changed files and a bounded unified diff of `SKILL.md` — the exact input for porting.
- `sync-upstream --accept <skill…>` records the current baseline and derived hashes for the named skills, which is how a port is acknowledged.

A moved baseline therefore fails `--check` until the derived skill is ported and accepted; a hand-edited derived file fails until accepted. The plugin runtime still never reads `upstream/`, never hashes anything, and never networks.

### 9. Repository, release and profile migration

Version `6.0.0`. Directory rename with `git mv`, `vendor/` deleted, workspace and lockfile importer rename, root scripts (`publish:dsh-hiss-work`, `smoke-profile.mjs` plugin list, `sync-upstream.mjs` package path and new lock shape), tag comments in `publish.yml` (the `dsh-*@*` pattern already matches), and docs. Profile migration is two host actions: install the new bundle from the package directory, remove the old `dsh-hiss-plugins` bundle; no row overrides exist in the profile to clean up. Legacy config is read through the fallback, so nothing is copied by hand.

### 10. The OpenSpec CLI is first-party code in this package

`bin/openspec.js` is the entry; `lib/openspec/` holds the implementation. It runs on the host's Node with built-in modules only, and `lib/workflow/openspec-cli.js` keeps its current job: an absolute command line `"<execPath>" "<package>/bin/openspec.js" …` for the model and the background initializer.

Contract kept from the previous CLI, because projects (including this repository) already have trees on disk: the `openspec/` layout, the change and spec file names, `.openspec.yaml` keys `schema`, `created`, `skip_specs`, `retire_capabilities`, the `changes/archive/<YYYY-MM-DD>-<name>/` convention, delta section headers (`ADDED`, `MODIFIED`, `REMOVED`, `RENAMED`, `Purpose`), and the JSON field names the skills read (`root`, `planningHome`, `changeRoot`, `artifactPaths`, `applyRequires`, `artifacts[].{id,outputPath,status,requires,missingDeps}`, `template`, `instruction`, `rules`, `context`, `resolvedOutputPath`, `dependencies`, `unlocks`).

Command surface: `init [path]`, `context`, `list [--specs]`, `show <item> [--type change|spec] [--no-scenarios]`, `status --change <name>`, `instructions <artifact|create|apply|archive> --change <name>`, `new change <name>`, `validate [item] [--all] [--specs] [--strict]`, `archive <name>`, `sync specs`, `version`. Each accepts `--json`; every command exits non-zero with a machine-readable error (`{ ok: false, error: { code, message, recovery } }`) when it cannot proceed. Deliberately absent: stores, worksets, lifecycle hooks, presets, feedback, dashboards, config profiles, standalone install, instruction-file `update`.

Implementation choices:

- **One built-in schema.** `spec-driven` with four artifacts — proposal, specs, design, tasks — and fixed edges (specs and design require proposal; tasks requires specs and design; implementation requires tasks). `schemas` and `templates` are not commands; the schema is documented in the `openspec` skill.
- **Minimal YAML reader.** `config.yaml` and `.openspec.yaml` are read with a small parser for the subset the format uses: comments, `key: value` scalars, block scalars (`|`, `>`), and nested maps for `rules` and `operations`. Anything else is an error naming the file and key, never a guess.
- **Templates and instruction text are first-party.** Written for this CLI, using the upstream instruction text as reference only; the upstream text stays in `upstream/openspec/` as the diff baseline.
- **Validation is deterministic.** Heading structure, normative wording, scenario trigger and outcome, delta headers, purpose for new capabilities, and under `--strict` the documented length limits.
- **Archive and sync share one merge.** Delta requirements are applied to main specs by header; a new capability's purpose is written; unrelated sections are preserved; a main spec is removed only under `retire_capabilities: true` with no other authored content.

Alternative considered: keep the third-party CLI and only rewrite the skills around a smaller surface. Rejected because the user asked for the CLI itself to be first-party.

Acceptance for the CLI is this repository's own tree: after the switch, `context`, `list`, `status`, `instructions`, `validate --strict`, `show` and `archive` must work on the existing changes and specs, including the change that implements this design.

## Risks / Trade-offs

- [Runtime realm does not bind the `bash` tool to Git Bash] → verify in the real profile after install; fallback is the second-row shape from decision 1.
- [Isolated shell realm changes which executor the plugin's own background initialization uses on Windows] → the realm is a child context of the row, so background init keeps resolving the host's root `shell`; if verification shows otherwise, mount the realm so that only the `bash` tool sees it.
- [Derived skills drift silently from upstream] → `--check` fails on any base or derived mismatch, and CI runs it.
- [The first-party CLI diverges from the on-disk trees users already have] → the contract above is fixed in the spec, and the CLI is exercised against this repository's existing changes, deltas and archive before release.
- [Pruned OpenSpec skills lose a step the old CLI handled] → the removed features (stores, lifecycle hooks, dashboards, config profiles) are not used by this plugin's workflow; the derived skills state the smaller surface explicitly, and the README lists what the CLI does not implement.
- [The CLI grows into a second product to maintain] → one schema, no plugin system, no network, no dependencies; anything a skill does not call is not built.
- [Ponytail baseline provenance is a historical snapshot, not a verified upstream checkout] → the sync command for `ponytail` looks for each skill under the upstream repository's skill directories and fails with a clear message when the layout differs; until then the existing bytes stay the baseline.
- [Legacy fallback keeps two sources of truth for a while] → the new file wins whenever it exists, and the first save creates it; legacy files are never written again.
- [A profile that keeps both bundles loaded registers duplicate commands and skills] → the migration removes the old bundle in the same step; duplicate command names surface as loader warnings if it is skipped.

## Migration Plan

1. Land the repository change on a branch; `pnpm test` and `pnpm check:upstream` must pass.
2. Install `dsh-hiss-work` into the profile from the package directory, then remove the `dsh-hiss-plugins` bundle; restart DSH. From then on this repository's own OpenSpec work runs on the first-party CLI.
3. Verify in the real host: the command list, the skill catalog, the Settings page under the new label, absence of a plugin tab, Git Bash through the plugin's `bash` tool, and that settings, rules and Subagent profiles still read from the legacy files.
4. Rollback: reinstall `dsh-hiss-plugins@5.3.0` and remove `dsh-hiss-work`; legacy files were never modified, so the old plugin reads them unchanged. New files written under the new names are ignored by the old version, and the old CLI reads the same `openspec/` trees the first-party CLI wrote.

## Open Questions

- Whether the GitHub repository itself is renamed to `dsh-hiss-work` (the package `homepage` and the derived `diagnosing-superpowers` text use the current repository URL).
- The exact skill directory layout of the Ponytail upstream repository at the pinned version, which the first `ponytail` sync will confirm.
