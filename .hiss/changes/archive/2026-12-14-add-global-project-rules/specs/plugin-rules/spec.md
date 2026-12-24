# Spec Delta

## Purpose

Provide plugin-owned global and project rules that users edit in the GUI and that are injected into every session's system prompt.

## ADDED Requirements

### Requirement: Global rules are editable from the sidebar

The plugin SHALL expose a `全局设定` global panel row in the left sidebar and SHALL let the user read and save one global rule text without editing `AGENTS.md`.

#### Scenario: Save and reload global rules

- **WHEN** the user opens `全局设定`, writes text, and saves it
- **THEN** the plugin persists the text in its own rules store and the next read shows the same text

#### Scenario: Clear global rules

- **WHEN** the user saves an empty global rule
- **THEN** the plugin removes the global rule from its store

### Requirement: Project rules are editable from the workspace menu

The plugin SHALL add a `项目设定` action to each workspace context menu and SHALL let the user read and save one rule text for that workspace without editing `AGENTS.md` or any project file.

#### Scenario: Save and reload project rules

- **WHEN** the user opens `项目设定` for a workspace, writes text, and saves it
- **THEN** the plugin persists the text keyed by that workspace's canonical path and the next read for the same workspace shows it

#### Scenario: Unknown workspace

- **WHEN** a project rules request names a workspace that the host cannot resolve
- **THEN** the request fails with a readable `workspace-not-found` error and no rule is written

### Requirement: Rules are injected as system-prompt sections

The plugin SHALL inject the global rule and the matching project rule into the system prompt as stable sections with literal text, and SHALL use the longest workspace path containing the session working directory.

#### Scenario: Global rule applies to every session

- **WHEN** a session assembles its system prompt
- **THEN** the `hiss-rules:global` section contains the stored global rule, or no text when it is empty

#### Scenario: Project rule applies only inside its workspace

- **WHEN** a session working directory is inside a workspace with a stored project rule
- **THEN** the `hiss-rules:project` section contains that rule; a session outside that workspace receives no project rule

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
