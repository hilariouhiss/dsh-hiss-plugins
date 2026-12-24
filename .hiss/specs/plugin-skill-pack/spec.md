# plugin-skill-pack Specification

## Purpose

Defines the first-party runtime skills the plugin registers, how each one is derived from its upstream baseline, and how an upstream release is followed without re-copying third-party skill files into the runtime.

## Requirements

### Requirement: Runtime skills are first-party versions derived from upstream

Every third-party skill the plugin ships SHALL be registered from a first-party file derived from its upstream baseline under `lib/skills/<registered-name>/`. Superpowers- and Ponytail-derived skills SHALL keep the upstream skill name; OpenSpec-derived skills SHALL register as `hiss` and `hiss-<x>` (from upstream `openspec` and `openspec-<x>`), while the verbatim baselines keep the upstream names. Method content and attribution notices SHALL be retained.

#### Scenario: Skill catalog

- **WHEN** a session lists the plugin's runtime skills
- **THEN** each derived skill appears under its registered name (including `hiss`, `hiss-explore`, `hiss-propose`, `hiss-apply-change`, `hiss-archive-change`) and resolves to a first-party file under `lib/skills/`, not to a baseline path under `upstream/`

#### Scenario: Attribution is retained

- **WHEN** the package notices are inspected
- **THEN** each upstream source, its version or commit, and its license are recorded

### Requirement: Derived skills follow one delta rule set

A derived skill SHALL NOT instruct the agent to create `docs/superpowers` specifications or plans, to install or upgrade a global CLI, or to install or update the skill through a third-party host marketplace. OpenSpec-derived skills SHALL state the plugin's `hiss-cli` command prefix, SHALL reference paths under `.hiss/`, and SHALL reference only commands that CLI implements. Plugin-owned names, commands and paths SHALL replace third-party product references.

#### Scenario: Planning-chain instruction

- **WHEN** a derived engineering skill's text is inspected
- **THEN** it routes durable planning to the unified workflow and OpenSpec instead of a Superpowers plan or spec file

#### Scenario: Third-party install instruction

- **WHEN** a derived skill's text is inspected
- **THEN** it contains no instruction to install, update, or enable the skill through another host's plugin marketplace or package manager

#### Scenario: hiss-cli command examples

- **WHEN** an OpenSpec-derived skill shows a command example
- **THEN** the skill states that the example's `hiss-cli` prefix is the plugin's bundled command and uses no `openspec` command, `openspec/` path or `openspec-*` skill name

#### Scenario: Unimplemented command

- **WHEN** an OpenSpec-derived skill's text is inspected
- **THEN** it names no command outside the plugin CLI's command set

### Requirement: An upstream change is followed through the lock file

Each derived skill SHALL record the baseline hash it was derived from in `upstream.lock.json`, keyed by its registered name; for OpenSpec-derived skills the baseline is looked up under the upstream `openspec*` name. After a baseline refresh, the offline upstream check SHALL report every derived skill whose baseline no longer matches the lock and SHALL fail until that skill is re-derived and the lock updated.

#### Scenario: Baseline moved

- **WHEN** a baseline was refreshed and one derived skill was not ported
- **THEN** the offline upstream check names that skill and exits non-zero

#### Scenario: Derived file edited by hand

- **WHEN** a derived skill file changes without a lock update
- **THEN** the offline upstream check reports the mismatch

### Requirement: Plugin-authored skills keep their names and invocation

The plugin-authored skills — the unified workflow entry, the planning-chain replacements, the automatic fix, feature, review and init skills, `simplify`, and the conditional `conventional-commits` and `keep-a-changelog` skills — SHALL stay registered under their current names with their current model and user invocation rules. The two convention skills SHALL be model-invocable only and SHALL be registered only while their own switch is enabled.

#### Scenario: Automatic skills after the rename

- **WHEN** a session lists model-invocable skills with both convention switches enabled
- **THEN** `hiss-fix`, `hiss-feat`, `hiss-review`, `hiss-init`, `conventional-commits` and `keep-a-changelog` are model-only and `simplify` is both model- and user-invocable

#### Scenario: Convention skills are not shipped when their switch is off

- **WHEN** both convention switches are disabled
- **THEN** neither `conventional-commits` nor `keep-a-changelog` is registered in any layer
