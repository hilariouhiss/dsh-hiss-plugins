# plugin-rules Specification

## Purpose

Provide plugin-owned global and project rules that users edit in the GUI and that are injected into every session's system prompt.

## Requirements

### Requirement: Rules are injected as system-prompt sections

The plugin SHALL inject the global rule and the matching project rule into the system prompt as stable sections with literal text, and SHALL use the longest workspace path containing the session working directory.

#### Scenario: Global rule applies to every session

- **WHEN** a session assembles its system prompt
- **THEN** the `hiss-work:rules-global` section contains the stored global rule, or no text when it is empty

#### Scenario: Project rule applies only inside its workspace

- **WHEN** a session working directory is inside a workspace with a stored project rule
- **THEN** the `hiss-work:rules-project` section contains that rule; a session outside that workspace receives no project rule

#### Scenario: Literal rule text

- **WHEN** a rule contains `{{...}}` or other prompt-looking text
- **THEN** the section preserves it literally rather than interpolating it

### Requirement: Rule storage is bounded and atomic

The plugin SHALL keep one rule text per scope under a bounded size, reject unsupported scopes or content, and write its store atomically.

#### Scenario: Oversized rule

- **WHEN** a rule write carries more than the configured byte limit
- **THEN** the write is refused with `too-large` and the stored rules are unchanged

#### Scenario: Failed write

- **WHEN** the host cannot persist the rules store
- **THEN** the request fails with `write-failed` and no partially written store is left behind

### Requirement: Global rules are editable from the plugin settings page

The plugin SHALL expose one global rule editor on its `dsh-hiss-work` settings page and SHALL let the user read and save one global rule text without editing `AGENTS.md`.

#### Scenario: Save and reload global rules

- **WHEN** the user opens the plugin settings page, writes global rule text, and saves it
- **THEN** the plugin persists the text in its own rules store and the next read on that page shows the same text

#### Scenario: Clear global rules

- **WHEN** the user saves an empty global rule
- **THEN** the plugin removes the global rule from its store

### Requirement: Project rules are editable through the settings page workspace picker

The plugin SHALL expose one project rule editor on its `dsh-hiss-work` settings page, SHALL let the user pick a registered workspace, and SHALL let the user read and save one rule text for the selected workspace without editing `AGENTS.md` or any project file.

#### Scenario: Save and reload project rules

- **WHEN** the user picks a workspace on the plugin settings page, writes project rule text, and saves it
- **THEN** the plugin persists the text keyed by that workspace's canonical path and the next read for the same workspace shows it

#### Scenario: Switch workspace

- **WHEN** the user picks another registered workspace
- **THEN** the editor loads that workspace's stored rule instead of the previous one

#### Scenario: Unknown workspace

- **WHEN** a project rules request names a workspace that the host cannot resolve
- **THEN** the request fails with a readable `workspace-not-found` error and no rule is written

#### Scenario: No registered workspaces

- **WHEN** the host reports no registered workspaces
- **THEN** the page explains that project rules are unavailable and offers no project rule editor

### Requirement: Rules persist under the new store and fall back to the legacy one

The plugin SHALL persist global and project rules in `~/.dsh/hiss-work-rules.json`. When that file is absent, it SHALL read `~/.dsh/hiss-rules.json` instead. Writes SHALL go only to the new file, and the legacy file SHALL never be modified or deleted.

#### Scenario: Upgrade with an existing legacy store

- **WHEN** the plugin reads rules and only `~/.dsh/hiss-rules.json` exists
- **THEN** the global rule and every project rule come from the legacy store

#### Scenario: First save after upgrade

- **WHEN** the user saves a rule while only the legacy store exists
- **THEN** the new store is written with the merged rules and the legacy store is unchanged

#### Scenario: Both stores exist

- **WHEN** both the new and the legacy store exist
- **THEN** the new store is authoritative
