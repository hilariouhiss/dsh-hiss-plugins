# Proposal

## Why

The first-party CLI still uses upstream OpenSpec names for everything a user types or sees: the `openspec` command, the `openspec/` project directory, the `/openspec` slash command and the thirteen `openspec-*` skills. That blurs it with the upstream CLI the project deliberately replaced, and a generated `openspec/` directory is easy to commit by accident. Rename the tool identity to `hiss-cli`, move its project directory to `.hiss/`, rename the slash command and skills to `hiss`, and let initialization create a self-ignoring `.gitignore`.

## What Changes

- **BREAKING** Rename the CLI to `hiss-cli`: entry `bin/hiss-cli.js`, implementation `lib/hiss-cli/`, the package `bin` key, usage and error text, machine-readable error codes, and exported names (`bundledHissCli`, `hissCliCommand`, `bundledHissSkills`, `HISS_SKILL_NAMES`, `lib/workflow/hiss-cli.js`, `lib/workflow/hiss-skills.js`).
- **BREAKING** The project directory is `.hiss/` only — no `openspec/` fallback: `.hiss/config.yaml`, `.hiss/specs/<capability>/spec.md`, `.hiss/changes/<name>/`, `.hiss/changes/archive/<YYYY-MM-DD>-<name>/`, and change metadata `.hiss.yaml` (was `.openspec.yaml`). Root resolution looks for the nearest ancestor containing `.hiss/`.
- **BREAKING** `hiss-cli init` creates `.hiss/` and writes `.hiss/.gitignore` containing `*`, so the directory ignores itself without touching the project root `.gitignore`. An already-initialized root is left untouched.
- **BREAKING** Rename the host slash command `/openspec` to `/hiss`, its prompt source kind from `openspec` to `hiss`, and the command-echo and prompt-source lists in the browser half to match.
- **BREAKING** Rename the thirteen OpenSpec-derived skills: `openspec` → `hiss`, and `openspec-<x>` → `hiss-<x>` (`hiss-explore`, `hiss-propose`, `hiss-new-change`, `hiss-continue-change`, `hiss-ff-change`, `hiss-update-change`, `hiss-apply-change`, `hiss-verify-change`, `hiss-sync-specs`, `hiss-archive-change`, `hiss-bulk-archive-change`, `hiss-onboard`). Skill text uses `hiss-cli` commands, `.hiss/` paths and the new cross-skill names. Upstream baselines keep their upstream names and bytes.
- Update the lock file to key derived skills by their registered (`hiss*`) names and teach `sync-upstream` the `openspec-*` → `hiss-*` mapping; regenerate notices.
- Update the plugin's init artifact and guidance (`.hiss/`), legacy project-skill shield list, docs, tests, and this repository's own tree: `git mv openspec .hiss`, and every `.openspec.yaml` becomes `.hiss.yaml`.
- Keep the OpenSpec method name in prose and all upstream attribution; only tool names change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-cli`: the command name, on-disk `.hiss/` layout, `.hiss.yaml` metadata, root marker, configuration paths and the new self-ignoring `.gitignore` written by `init`.
- `plugin-features`: the registered slash command is `/hiss` instead of `/openspec`; initialization expects `.hiss/`.
- `plugin-skill-pack`: the OpenSpec-derived skills register under `hiss` and `hiss-*` names while their baselines keep upstream names, and the lock file keys derived skills by those registered names.

## Impact

- `dsh-hiss-work/bin/openspec.js`, `lib/openspec/**`, `lib/workflow/{index,control,policy,openspec-cli,openspec-skills,project-skills,migration}.js`, `lib/setup/plan.js`, `lib/client.js`, `lib/skills/openspec*/`, `package.json`, `upstream.lock.json`, `THIRD_PARTY_NOTICES.md`, `test/**`, `scripts/sync-upstream.mjs`.
- Repository tree: `openspec/` becomes `.hiss/`; change metadata files become `.hiss.yaml`; docs (`README.md`, `dsh-hiss-work/README.md`, `AGENTS.md`, `CHANGELOG.md`).
- Installed profiles: the plugin update replaces the CLI, slash command and skill names in one step; existing `openspec/` trees and `/openspec` input are not migrated or recognized.
