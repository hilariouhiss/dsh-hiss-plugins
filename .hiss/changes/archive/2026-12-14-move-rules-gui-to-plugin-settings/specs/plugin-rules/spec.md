# Spec Delta

## REMOVED Requirements

### Requirement: Global rules are editable from the sidebar

**Reason**: The two rule editors are consolidated into the plugin's settings page.

**Migration**: Edit the global rule in Settings → `dsh-hiss-plugins`; the rules store and injected text are unchanged.

### Requirement: Project rules are editable from the workspace menu

**Reason**: The two rule editors are consolidated into the plugin's settings page, which has no workspace menu.

**Migration**: Edit the project rule in Settings → `dsh-hiss-plugins` and pick the workspace in the page's workspace selector; the rules store and injected text are unchanged.

## ADDED Requirements

### Requirement: Global rules are editable from the plugin settings page

The plugin SHALL expose one global rule editor on its `dsh-hiss-plugins` settings page and SHALL let the user read and save one global rule text without editing `AGENTS.md`.

#### Scenario: Save and reload global rules

- **WHEN** the user opens the plugin settings page, writes global rule text, and saves it
- **THEN** the plugin persists the text in its own rules store and the next read on that page shows the same text

#### Scenario: Clear global rules

- **WHEN** the user saves an empty global rule
- **THEN** the plugin removes the global rule from its store

### Requirement: Project rules are editable through the settings page workspace picker

The plugin SHALL expose one project rule editor on its `dsh-hiss-plugins` settings page, SHALL let the user pick a registered workspace, and SHALL let the user read and save one rule text for the selected workspace without editing `AGENTS.md` or any project file.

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
