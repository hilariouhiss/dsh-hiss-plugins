# plugin-features Specification

## Purpose

Defines what the single always-on plugin registers in a DSH profile — commands, skills, prompt sections, realms and host integrations — how it degrades when an optional host service is missing, and the grammar of its control command.

## Requirements

### Requirement: One row registers every feature

The single row SHALL register the host commands `/init`, `/fix`, `/feat`, `/review`, `/hiss`, `/ponytail` and `/workflow`, the runtime skill pack, workflow, ponytail, initialization, rules, commit-convention and CodeGraph prompt sections, bundled CodeGraph MCP, Subagent profiles and combined reporting, the settings route, project initialization, convention skill and hook sync, and AGENTS.md auto-maintenance. No feature SHALL need a separate row, and `/openspec` SHALL NOT be registered.

#### Scenario: Fresh profile activation

- **WHEN** a profile with the bundle installed starts
- **THEN** every command, skill, prompt section and integration above is active without enabling anything else and `/hiss` is registered instead of `/openspec`

#### Scenario: Nothing to switch

- **WHEN** a user looks for a way to disable one feature from the plugin's own pages
- **THEN** the plugin offers no per-feature switch other than the add-on switches in its Settings section

### Requirement: Missing optional host services degrade cleanly

Each feature SHALL mount only when the host services it needs exist, and a missing optional service SHALL remove only that feature's contribution without failing the plugin or the other features.

#### Scenario: No skills service

- **WHEN** the host has no skills service
- **THEN** no runtime skills are registered and the host commands still work

#### Scenario: No web server

- **WHEN** the host has no web server
- **THEN** the settings route is not mounted and every other feature keeps working

### Requirement: Git Bash runs in the plugin's own shell realm

On Windows, when Git Bash can be resolved, the plugin SHALL provide its own shell realm in which the host `bash` tool runs Git Bash, and SHALL NOT replace or shadow the host's root shell. On other platforms, or when Git Bash cannot be resolved, the plugin SHALL mount nothing for this feature.

#### Scenario: Windows with Git Bash

- **WHEN** the plugin activates on Windows with Git for Windows installed
- **THEN** the plugin's `bash` tool runs Git Bash and other rows still resolve the host's own shell

#### Scenario: Git Bash missing

- **WHEN** Git Bash cannot be resolved
- **THEN** the plugin logs one warning and mounts no shell realm

### Requirement: `/workflow` reports status and plans or applies migration

`/workflow` SHALL accept `status` (also the default with no argument), `migrate`, and `migrate --apply`. It SHALL NOT toggle any plugin. Any other input SHALL return a usage error that states the workflow is always on.

#### Scenario: Status without arguments

- **WHEN** the user runs `/workflow`
- **THEN** the command reports that the unified workflow is active

#### Scenario: Former switch input

- **WHEN** the user runs `/workflow on` or `/workflow off`
- **THEN** the command returns a usage error and changes nothing

#### Scenario: Migration preview is read-only

- **WHEN** the user runs `/workflow migrate` without `--apply`
- **THEN** the command hands the model a read-only migration protocol and no project file is changed

### Requirement: Fix and feature commands always use the unified triage

`/fix` and `/feat` SHALL always hand the model the unified workflow prompt, so Direct and Focused work stays in conversation and a Full change lets OpenSpec own the planning artifacts. There SHALL be no standalone fallback prompt.

#### Scenario: Feature request

- **WHEN** the user runs `/feat <request>`
- **THEN** the queued prompt carries the unified triage rules and the bundled OpenSpec command

### Requirement: Legacy project skills are moved aside on activation

The plugin SHALL move project-level skill entries that collide with its own skill names into `.dsh-hiss-work/migration-backup/<UTC-timestamp>/` inside the project, preserving relative paths, for sessions already open at activation and for each new session. It SHALL NOT delete them, overwrite an existing backup, or touch unrelated skills.

#### Scenario: Colliding project skill

- **WHEN** the plugin activates in a project whose `.agents/skills` holds a skill with one of the plugin's skill names
- **THEN** that entry is moved into a new backup directory with its relative path intact

#### Scenario: Unrelated project skill

- **WHEN** a project skill has a name the plugin does not register
- **THEN** it stays where it is
