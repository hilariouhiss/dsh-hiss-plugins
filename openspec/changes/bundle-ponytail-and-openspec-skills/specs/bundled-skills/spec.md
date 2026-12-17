# Spec Delta

## Purpose

Define plugin-owned runtime skill sets for Ponytail and OpenSpec so both remain usable without externally installed skills while preserving feature boundaries and the unified workflow.

## ADDED Requirements

### Requirement: Ponytail provides its complete bundled skill set

While the Ponytail row is active, the plugin SHALL register the six bundled Ponytail skills as model- and user-invocable runtime skills with their upstream instructions. The `/ponytail` command SHALL load the winning `ponytail` skill without requiring any user- or project-level installation.

#### Scenario: Bundled Ponytail skills are available

- **WHEN** the Ponytail row is active and no external Ponytail skills are installed
- **THEN** the six bundled `ponytail*` skill names can be listed and loaded with non-empty descriptions and their bundled instructions

#### Scenario: Switching Ponytail level

- **WHEN** the user runs `/ponytail lite`, `/ponytail full`, or `/ponytail ultra`
- **THEN** the command loads the winning bundled `ponytail` skill, injects its rendered instructions, and records the requested level without contacting an external skill root

### Requirement: OpenSpec provides its complete bundled skill set

While the workflow row is active, the plugin SHALL register the thirteen bundled OpenSpec 2.4.1 skills as runtime skills. Each bundled OpenSpec skill SHALL direct the model to execute the package's bundled CLI command instead of a `PATH` lookup or a global installation, and the `openspec` skill SHALL keep its reference files available from its resource directory.

#### Scenario: OpenSpec skills are available without installation

- **WHEN** the workflow row is active and no global or project OpenSpec skill set is installed
- **THEN** `openspec` and the twelve `openspec-*` workflow skills can be listed and loaded with their bundled instructions

#### Scenario: OpenSpec skill invokes the bundled CLI

- **WHEN** a bundled OpenSpec skill instructs the model to run an `openspec ...` command
- **THEN** its instructions identify the bundled Node.js CLI entry as the command prefix and state that examples use `openspec` as shorthand for that bundled command, with no `PATH` detection or global install

#### Scenario: OpenSpec references resolve

- **WHEN** the bundled `openspec` skill refers to `references/answers.md`, `references/project-config.md`, or `references/where-things-stand.md`
- **THEN** those files exist under the skill's directory resource base

### Requirement: Bundled skills preserve feature ownership and precedence

Ponytail skills SHALL belong to the Ponytail row and OpenSpec skills SHALL belong to the workflow row. Disabling either row SHALL withdraw only its own skills. Existing runtime precedence over user-level skills, project-level override behavior, unified workflow triage, OpenSpec planning ownership, confirmation gates, and `/openspec` routing SHALL remain unchanged, with no new command or switch.

#### Scenario: Rows toggle independently

- **WHEN** the workflow row is disabled while the Ponytail row remains active
- **THEN** OpenSpec skills and workflow prompts are withdrawn while the Ponytail skills, hint, and `/ponytail` command remain available

#### Scenario: User-level duplicates do not replace bundled skills

- **WHEN** a user-level skill has the same name as a bundled Ponytail or OpenSpec skill
- **THEN** the plugin runtime skill wins within the active row without deleting or editing the user-level copy

#### Scenario: Unified workflow remains authoritative

- **WHEN** a Full change is requested in a session with both rows active
- **THEN** `hiss-workflow`, OpenSpec planning ownership, and the existing confirmation gates still govern the task, and no `/opsx-*` command or new feature switch is added

### Requirement: Bundled skill sources stay attributed and synchronized

The shipped package SHALL include the bundled skill files. OpenSpec skill files SHALL be generated from the pinned vendored CLI templates and covered by the offline upstream lock check; Ponytail skill copies SHALL retain their upstream version, source, and MIT license attribution.

#### Scenario: Packed package includes skills

- **WHEN** the plugin package is packed
- **THEN** all bundled Ponytail and OpenSpec `SKILL.md` files and the OpenSpec reference files are present through the shipped `lib/` tree

#### Scenario: Bundled OpenSpec skills drift

- **WHEN** a file under the bundled OpenSpec skill directory differs from the locked tree
- **THEN** the offline upstream lock check fails with a clear error
