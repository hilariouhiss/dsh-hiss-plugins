# Design

## Context

The plugin ships a first-party CLI and skills that still use upstream names (`openspec` command, `openspec/` directory, `.openspec.yaml` metadata, `/openspec` slash command, thirteen `openspec-*` skills). This change renames the tool identity everywhere a user or a file system observes it; the OpenSpec method name, upstream baselines and attribution stay as they are. See `proposal.md` for motivation and the delta specs for required behavior.

## Goals / Non-Goals

**Goals:**

- One consistent tool name: `hiss-cli` for the command, `hiss` for the slash command and skill prefix, `.hiss/` for the project directory, `.hiss.yaml` for change metadata.
- No silent compatibility layer: only `.hiss/` is recognized; this repository migrates its own tree in the same change.
- Initialization leaves a self-ignoring `.hiss/.gitignore`.

**Non-Goals:**

- No migration or fallback for existing `openspec/` trees, `.openspec.yaml` files, `/openspec` input or `openspec-*` skill names.
- No change to commands, JSON answers, artifact graph, validation rules, store contents or other features.
- No rename of the upstream baselines under `upstream/openspec/` or of the OpenSpec method name in prose.

## Decisions

### 1. Name map

| Surface | Before | After |
|---|---|---|
| bin entry and `package.json` `bin` key | `openspec` / `./bin/openspec.js` | `hiss-cli` / `./bin/hiss-cli.js` |
| CLI implementation | `lib/openspec/` | `lib/hiss-cli/` |
| CLI helper module | `lib/workflow/openspec-cli.js` | `lib/workflow/hiss-cli.js` |
| skill-pack module | `lib/workflow/openspec-skills.js` | `lib/workflow/hiss-skills.js` |
| helper exports | `bundledOpenspec`, `openspecCommand`, `bundledOpenspecSkills`, `OPENSPEC_SKILL_NAMES` | `bundledHissCli`, `hissCliCommand`, `bundledHissSkills`, `HISS_SKILL_NAMES` |
| error classes/codes | `OpenspecError`, `no_openspec_root` | `HissCliError`, `no_hiss_root` |
| project directory | `openspec/` | `.hiss/` |
| change metadata | `.openspec.yaml` | `.hiss.yaml` |
| slash command and prompt source kind | `/openspec`, `openspec` | `/hiss`, `hiss` |
| OpenSpec-derived skills | `openspec`, `openspec-*` | `hiss`, `hiss-*` |

Internal identifiers in `lib/hiss-cli/` that carry the old name only as module docs or local variable names are renamed when touched; behavior is unchanged. Log prefixes stay `dsh-hiss-work:`.

### 2. `.hiss/` only, with `.hiss.yaml`

Root resolution looks for the nearest ancestor containing a `.hiss/` directory; `init` creates `.hiss/`, `.hiss/specs/`, `.hiss/changes/`, `.hiss/changes/archive/` and `.hiss/config.yaml`. A change's metadata file is `.hiss.yaml`. The former `openspec/` directory and `.openspec.yaml` are neither read nor written; a project with only the old layout answers the no-root error.

This repository migrates with `git mv openspec .hiss` and renames every `.openspec.yaml` under `.hiss/changes/` (active and archived) to `.hiss.yaml`. Migrated files were already tracked, so they stay tracked; the repository's own `.hiss/` deliberately carries no self-ignoring `.gitignore`, because its specs and changes are versioned here. New files created under `.hiss/` in other projects by `hiss-cli init` are covered by the generated `.hiss/.gitignore`.

The OpenSpec capability id `openspec-cli` stays as the historical identifier of the capability in this repository's specs; its requirement text is updated to the new names.

### 3. init writes a self-ignoring `.gitignore` once

When `init` creates a root, it writes `.hiss/.gitignore` with the exact content `*` (plus newline) unless that file already exists. It never touches the project root `.gitignore`. An already-initialized root (`.hiss/config.yaml` present) returns `alreadyInitialized` and writes nothing, so an existing `.hiss/.gitignore` is never overwritten.

### 4. Host command, prompt sources and client lists

`lib/workflow/index.js` registers the command as `hiss` and the `/hiss` follow-up carries the unified prompt with the `hiss-cli` prefix; the prompt's message source kind becomes `hiss`. `lib/client.js` moves `openspec` out of `ECHOED_COMMANDS` and `COMMAND_PROMPT_SOURCES` and adds `hiss` instead, keeping the echo and prompt-hiding behavior. `policy.js`, `workflowSkillText` and `workflowPrompt` replace `openspec <cmd>` examples with `hiss-cli <cmd>`, `openspec init` with `hiss-cli init`, and `/openspec` with `/hiss`; the OpenSpec method name stays.

Project initialization (`lib/setup/plan.js`) keys the planned run `hiss`, checks `.hiss/` for its artifact, and advertises `hiss-cli init`. `lib/workflow/project-skills.js` shields the current runtime skill names only (including `hiss` and `hiss-*`); it no longer classifies `openspec-*` project skills, which no longer collide.

### 5. Skills: registered names change, baselines and mapping are explicit

`lib/skills/openspec` becomes `lib/skills/hiss`, and each `lib/skills/openspec-<x>` becomes `lib/skills/hiss-<x>`; `lib/skills/openspec` references `references/*` move with it. Skill files update frontmatter names, `hiss-cli` command examples, `.hiss/` paths, `.hiss.yaml`, cross-skill names (`hiss-*`) and prose that names the CLI; the method name "OpenSpec" remains. Other derived skills and plugin-authored text (policies, wrappers, `hiss-fix`/`hiss-feat` builders, `simplify`) update tool-name references the same way.

`upstream/openspec/<upstream-name>/` baselines stay byte-identical with upstream names. `upstream.lock.json` records derived skills under their registered names (`hiss`, `hiss-explore`, …); `scripts/sync-upstream.mjs` maps registered name → upstream name for the `openspec` source (`hiss` → `openspec`, `hiss-<x>` → `openspec-<x>`) when refreshing baselines, hashing or printing a port diff, and maps upstream name → registered name when listing changed skills. `--accept` takes registered names. `--notices` lists registered names. After the port, run `--accept` for the 29 renamed/edited skills and `--notices`.

### 6. Verification

Unit suites updated alongside each slice; full package and root tests, `pnpm check:upstream`, `scripts/smoke-profile.mjs`. In the running host: the `/hiss` command and the `hiss-*` skills are present, `/openspec` is gone, the prompt shows `hiss-cli` with the package entry, and Git Bash, CodeGraph, Subagents, settings route and the Settings section still work. Archive this change with the renamed CLI as the end-to-end check of `.hiss/` and `.hiss.yaml`.

## Risks / Trade-offs

- [Existing projects with `openspec/` trees stop being recognized] → intended breaking change; the README and CHANGELOG state it, and `hiss-cli init` starts a fresh `.hiss/`.
- [Partial rename leaves `openspec` command text in a skill or prompt] → tests assert that no derived skill or policy text contains an `openspec` command, `openspec/` path or `openspec-*` skill reference; upstream baselines, notices and the method name are exempt.
- [Lock key rename desyncs sync bookkeeping] → the mapping is one function covered by tests for `hiss` and `hiss-<x>`; `--check` fails loudly on any mismatch.
- [The repository's own `.hiss/` has no self-ignoring `.gitignore`] → deliberate, so newly created change files remain committable; documented in the design and README.
- [An old installed copy shadows the renamed plugin during the transition] → the profile update replaces the package in one step and removes the old bundle.

## Migration Plan

1. Create this change under `openspec/changes/`, then `git mv openspec .hiss` and rename `.openspec.yaml` files to `.hiss.yaml`.
2. Implement the rename, run the checks, commit.
3. Reinstall/reload the plugin in the profile, verify in the running host, then archive this change with `hiss-cli archive` and commit.
4. Rollback: restore the previous commit; the old plugin and CLI read the restored `openspec/` tree unchanged.
