# Tasks

## 1. Package identity and the single row

- [x] 1.1 Rename the package directory with `git mv dsh-hiss-plugins dsh-hiss-work`, update `pnpm-workspace.yaml`, the root `package.json` scripts and `pnpm-lock.yaml` importer, then run `pnpm install --lockfile-only` and confirm `pnpm -r ls` resolves the renamed workspace package.
- [x] 1.2 Update `dsh-hiss-work/test/patch.test.js` first to require exactly one top-level row whose id and name are `dsh-hiss-work`, no `cordis:group`, no row-level `isolate`, and no retired row ids; run `node --test test/patch.test.js` from the package directory and confirm it fails.
- [x] 1.3 Rewrite `cordis.patch.yml` to the single row and rerun `node --test test/patch.test.js` until green.
- [x] 1.4 Update `dsh-hiss-work/test/manifest.test.js` first for the new name, version `6.0.0`, removed feature subpath and icon exports, a `files` list that ships `bin/`, `lib/`, `locale/`, `upstream/` and no `vendor/`, and dependencies limited to the pinned CodeGraph package; run it and confirm it fails.
- [x] 1.5 Update `package.json` (name, version, description, keywords, author, homepage, repository directory, exports, files) and rerun `node --test test/manifest.test.js` until green.

## 2. First-party OpenSpec CLI

- [x] 2.1 Add `test/openspec/cli.test.js` first for the fixed command set, usage plus non-zero exit for an unknown command, `--json` answers, identical behavior with an empty `PATH`, and `version` printing the package version; run it and confirm it fails, then create `bin/openspec.js` and the `lib/openspec/` entry with argument parsing and the command table, and rerun until green.
- [x] 2.2 Add `test/openspec/root.test.js` and `test/openspec/yaml.test.js` first for nearest-root resolution, a machine-readable no-root error that creates nothing, the documented configuration subset, and errors that name the file and key for unsupported schemas or syntax; run them and confirm they fail, then implement root resolution and the minimal YAML reader and rerun until green.
- [x] 2.3 Add `test/openspec/status.test.js` and `test/openspec/instructions.test.js` first for the built-in `spec-driven` artifact graph, artifact statuses with unmet dependencies, `applyRequires`, and the instruction answers for each artifact plus `create`, `apply` and `archive`; run them and confirm they fail, then implement the schema, first-party templates and instruction texts, `status` and `instructions`, and rerun until green.
- [x] 2.4 Add `test/openspec/read.test.js` first for `context`, `list`, `list --specs` and `show` (with `--type` and `--no-scenarios`) against a fixture copied from this repository's existing tree; run it and confirm it fails, then implement the read commands and rerun until green.
- [x] 2.5 Add `test/openspec/write.test.js` first for `init` (idempotent, refuses to overwrite), `new change` (scaffold with `.openspec.yaml` only), `archive` (dated archive path plus delta merge) and `sync specs` (merge without moving), including added, modified, removed and renamed requirements, purpose for a new capability, preserved unrelated sections and `retire_capabilities`; run it and confirm it fails, then implement the write commands and rerun until green.
- [x] 2.6 Add `test/openspec/validate.test.js` first for requirement and scenario structure, delta headers, purpose for new capabilities, `--strict` length limits, `--all` and `--specs`, and exit statuses; run it and confirm it fails, then implement `validate` and rerun until green.
- [x] 2.7 Remove `vendor/openspec` with `git rm -r`, repoint `lib/workflow/openspec-cli.js` and `lib/setup/plan.js` at `bin/openspec.js`, update `test/workflow/openspec-cli.test.js` and `test/setup/plan.test.js` first, and rerun both until green.
- [x] 2.8 Run the new CLI against this repository's own `openspec/` tree — `context --json`, `list --json`, `status --change fuse-plugin-into-dsh-hiss-work --json`, `instructions <artifact> --change fuse-plugin-into-dsh-hiss-work --json`, `validate --strict`, `show` — and record that each answers correctly without touching the tree.

## 3. Fuse the runtime into one entry

- [x] 3.1 Update `test/workflow/index.test.js`, `test/ponytail/index.test.js`, `test/extend/index.test.js`, `test/extend/workflow-link.test.js` and `test/workflow/control.test.js` first for plain `mount` functions without plugin `name`/`inject`, no workflow link, `/fix` and `/feat` always using the unified prompt, and `/workflow` accepting only `status` and `migrate [--apply]`; run those files and confirm they fail.
- [x] 3.2 Convert `lib/{workflow,ponytail,extend}/index.js` to `mountX(ctx)` functions that mount through `ctx.inject` for the services they need, delete `lib/workflow/link.js`, point extend at `commandPrompt` from `policy.js`, and remove the workflow-inactive branch from the policy text; rerun the tests from 3.1 until green.
- [x] 3.3 Update `test/workflow/control.test.js` and `lib/workflow/control.js` so `/workflow` no longer injects `pluginManager`, reports the always-on state, returns the usage error for `on`/`off`, and keeps migration; rerun the control test until green.
- [x] 3.4 Update `test/gitbash/index.test.js` first to require a runtime realm created with `ctx.isolate("shell").isolate("settings")` that mounts the executor and the host `bash` tool only on Windows after Git Bash resolves; run it and confirm it fails, then implement it in `lib/gitbash/index.js` and rerun until green.
- [x] 3.5 Rewrite `lib/index.js` as the single entry with `inject = []` that mounts setup, Subagent defaults, CodeGraph, workflow, ponytail, extend, `/workflow` and the git-bash realm; add `test/index.test.js` asserting each mount is reached and that a host without an optional service loses only that contribution; run `node --test test/index.test.js` until green.
- [x] 3.6 Update `lib/setup/index.js` and `lib/setup/plan.js` to drop the workflow-active link, rename the guidance section to `hiss-work:init-guidance`, and rename the init lock directory to `hiss-work-init`; update `test/setup/index.test.js` and `test/setup/plan.test.js` first, then rerun them until green.

## 4. Settings, configuration and rules rename

- [x] 4.1 Update `test/setup/settings.test.js` and `test/setup/rules.test.js` first for the new file names, read-only fallback to `hiss-plugins.json` and `hiss-rules.json` when the new file is absent, new-file precedence when both exist, writes only to the new file, and unchanged legacy key mapping; run them and confirm they fail.
- [x] 4.2 Implement the new paths and fallback in `lib/setup/settings.js` and `lib/setup/rules.js`, rename the section names to `hiss-work:rules-global` and `hiss-work:rules-project` and the effect labels to `hiss-work.*`, and rerun the tests from 4.1 plus `test/setup/actions.test.js` until green.
- [x] 4.3 Move the settings route to `/hiss-work/settings` in `lib/setup/index.js` and `test/setup/index.test.js`, keeping method, size limit and action behavior; rerun the setup index test until green.
- [x] 4.4 Rename the project backup directory to `.dsh-hiss-work/migration-backup/` in `lib/workflow/project-skills.js` and `lib/workflow/migration.js`, update `test/workflow/project-skills.test.js` and `test/workflow/migration.test.js` first, and rerun them until green.
- [x] 4.5 Rename the log prefixes, module doc comments and `lib/codegraph` messages to `dsh-hiss-work`, update the affected assertions in `test/codegraph/*.test.js`, and rerun the CodeGraph tests until green.

## 5. Browser half without the toggle tab

- [x] 5.1 Update `test/client.test.js` first to require no Plugins-page tab, no feature switches and no `pluginManager` usage, while keeping the settings section, the command echo and the hidden command prompt under the `dsh-hiss-work` id, `hissWork` namespace and `/hiss-work/settings` route; run it and confirm it fails.
- [x] 5.2 Remove the tab, feature list and toggle helpers from `lib/client.js`, apply the new ids, namespace, route and labels, and rerun `node --test test/client.test.js` until green.
- [x] 5.3 Update `locale/zh.json` and `locale/en.json` display text to `dsh-hiss-work`, drop the feature-switch entries, and confirm the client test's dictionary key check still passes.

## 6. First-party skill pack with upstream baselines

- [x] 6.1 Move the verbatim baselines with `git mv` to `upstream/superpowers/<name>/`, `upstream/ponytail/<name>/` and `upstream/openspec/<name>/`, and add `test/skills.test.js` first: no registered skill resolves under `upstream/`, every derived skill keeps its name and parses, no derived text contains a `docs/superpowers` planning instruction, a global CLI install instruction or a third-party marketplace step, and no OpenSpec-derived skill names a command outside the first-party command set; run it and confirm it fails.
- [x] 6.2 Create the derived skills under `lib/skills/<name>/` by applying the delta rules from `design.md` to each baseline, keeping the runtime-generated CLI prefix note in `bundledOpenspecSkills` and removing store, workset, lifecycle, preset, feedback, dashboard and config-profile branches; rerun `node --test test/skills.test.js` until green.
- [x] 6.3 Point `lib/workflow/skills.js`, `lib/workflow/openspec-skills.js` and `lib/ponytail/skills.js` at `lib/skills/`, drop the `upstream/` readers, keep the exported function names, skill names, `resourceBase` shape and `source` values stable, and add `test/skills.test.js` coverage for the registered pack; rerun `node --test test/skills.test.js` until green.
- [x] 6.4 Rewrite `upstream.lock.json` to the per-source, per-skill `base` and `derived` shape with no vendored-tree entry, write one `upstream/<source>/NOTICE.md` per source with repository, revision, license and change list, remove the three old notice files, and update `test/upstream-lock.test.js` for the new paths and shape; run it until green.
- [x] 6.5 Update `scripts/sync-upstream.mjs` for the renamed package, the `upstream/` baselines, the new lock shape, `--accept <skill…>`, the per-skill changed-file list and bounded `SKILL.md` diff on sync, and an `openspec` sync that extracts skill templates from the pinned npm tarball in a temporary directory without importing any CLI code; extend `test/upstream-lock.test.js` to cover check failure on a moved baseline, on an unaccepted derived edit, and acceptance; run `node --test dsh-hiss-work/test/upstream-lock.test.js` and `node scripts/sync-upstream.mjs --check` until both pass.

## 7. Repository scripts and documentation

- [x] 7.1 Update `scripts/smoke-profile.mjs` to install `dsh-hiss-work`, update `scripts/resolve-tag.test.mjs` fixtures to the new name, and run `node --test scripts/resolve-tag.test.mjs` until green.
- [x] 7.2 Update the tag comment in `.github/workflows/publish.yml` and the root `package.json` publish script name, and confirm `node scripts/resolve-tag.mjs dsh-hiss-work@6.0.0 --json` resolves the package.
- [x] 7.3 Rewrite the package `README.md` for one row, no switches, the `/workflow` grammar, the renamed paths, the first-party OpenSpec CLI with the commands it does not implement, the skill-pack layout and sync workflow, and the legacy fallback; reread it against the specs and confirm no stale row, switch, old path or vendored-CLI claim remains.
- [x] 7.4 Update the root `README.md`, `AGENTS.md` and `LICENSE` for the new package name and tag, add the `6.0.0` entry to `CHANGELOG.md` describing the breaking rename, the removed switches and tab, the `/workflow` change, the first-party CLI and the profile migration, and regenerate `THIRD_PARTY_NOTICES.md` through the sync script.

## 8. Integration verification

- [x] 8.1 Run the full package suite (`node --test-isolation=none --test` from `dsh-hiss-work`) and the root `pnpm test`, fix every failure, and record the commands and results.
- [x] 8.2 Run `pnpm check:upstream` and confirm it passes against the new lock shape.
- [x] 8.3 Install `dsh-hiss-work` into the `desktop` profile from the package directory, remove the `dsh-hiss-plugins` bundle, and record the plugin manager's application result for both actions.
- [x] 8.4 Run `node scripts/smoke-profile.mjs` from a normal shell and record its verdict, or record the concrete environment limitation that blocked it.
- [x] 8.5 After DSH restarts on the updated profile, verify in the real host that all seven commands are registered, the skill catalog contains the derived skills, the Settings page appears under `dsh-hiss-work` with no Plugins-page tab, settings, rules and Subagent profiles still read from the legacy files, the plugin's `bash` tool runs Git Bash, and the first-party OpenSpec command runs from the installed package; record what was verified and what remains unverified.

## Workflow follow-up

- Archive the change after the review requirements in `AGENTS.md` are satisfied, using the first-party CLI.
- Verify the archived result and the synced `plugin-rules` spec.
