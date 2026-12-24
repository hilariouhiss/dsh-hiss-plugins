# plugin-settings Specification

## Purpose

Defines the plugin's own settings surface — which page and route exist, what the persisted settings document contains, how a legacy document is still read, and which project paths the plugin owns.

## Requirements

### Requirement: The plugin contributes a settings page and no Plugins-page tab

The plugin SHALL contribute one Settings section labeled `dsh-hiss-work` with the project-initialization mode, the Subagent combined-report ratio and profile list, the global and project rule editors, and an extras group of three checkbox switches: `Conventional Commits` for `conventionalCommits`, `Keep a Changelog` for `keepAChangelog`, and `autoAgentsMd` (Chinese “自动维护 AGENTS.md”, English “Maintain AGENTS.md automatically”). It SHALL NOT contribute a tab to the Plugins page.

#### Scenario: Settings page content

- **WHEN** the user opens the `dsh-hiss-work` settings section
- **THEN** the initialization mode, the Subagent settings, both rule editors and the three extras switches are present

#### Scenario: Toggling an extras switch

- **WHEN** the user changes any of the three switches
- **THEN** the page saves that boolean through the settings route, disables the control while the save is pending, shows the saved response, and keeps the previous value with a failure message when the save fails

#### Scenario: Plugins page

- **WHEN** the user opens the Plugins page
- **THEN** this plugin contributes no tab of its own

### Requirement: The settings route keeps its contract under the new path

The plugin SHALL serve its settings route at `/hiss-work/settings` for `POST` only, with the same actions and answers as before: read and set settings, read and write rules, and list workspaces. A body over the size limit SHALL be refused unread.

#### Scenario: Read settings

- **WHEN** the browser half posts a read action to `/hiss-work/settings`
- **THEN** the route answers with the current settings document

#### Scenario: Wrong method

- **WHEN** a request uses a method other than `POST`
- **THEN** the route answers `405` and changes nothing

### Requirement: Settings persist under the new file and fall back to the legacy one

The plugin SHALL persist its settings in `~/.dsh/hiss-work.json`. When that file is absent, it SHALL read `~/.dsh/hiss-plugins.json` instead. Writes SHALL go only to the new file, and the legacy file SHALL never be modified or deleted.

#### Scenario: Upgrade with an existing legacy document

- **WHEN** the plugin reads settings and only `~/.dsh/hiss-plugins.json` exists
- **THEN** it returns the legacy document's settings, including Subagent profiles and the report ratio

#### Scenario: First save after upgrade

- **WHEN** the user saves a setting while only the legacy document exists
- **THEN** the new file is written with the merged result and the legacy file is unchanged

#### Scenario: Both documents exist

- **WHEN** both the new and the legacy document exist
- **THEN** the new document is authoritative

### Requirement: Initialization mode keeps its three values and legacy key mapping

The persisted initialization mode SHALL be one of `always`, `smart`, or `off`, with a missing, corrupt, or unrecognized value read as `off`. A legacy document without a valid mode SHALL keep its existing mapping from the two former boolean switches.

#### Scenario: Corrupt mode

- **WHEN** the stored mode is not one of the three values
- **THEN** the plugin reads the mode as `off`

#### Scenario: Legacy both-on switches

- **WHEN** a legacy document has both former boolean switches set to true and no mode
- **THEN** the plugin reads the mode as `always`

### Requirement: The plugin owns the `.dsh-hiss-work` project directory

Backup directories the plugin creates inside a project SHALL live under `.dsh-hiss-work/`. An existing `.dsh-hiss-plugins/` directory SHALL be left untouched.

#### Scenario: New backup

- **WHEN** the plugin backs up project files
- **THEN** the backup path starts with `.dsh-hiss-work/`

#### Scenario: Old backups remain

- **WHEN** a project already contains `.dsh-hiss-plugins/migration-backup/`
- **THEN** the plugin neither reads nor removes it

### Requirement: Commit-convention switches are validated booleans enabled by default

The settings document SHALL carry `conventionalCommits` and `keepAChangelog` as booleans, both read as `true` when absent or invalid. The settings route SHALL accept only booleans for either key, rejecting any other value with `invalid-value` and leaving storage unchanged; the read action and every settings write SHALL return both effective values.

#### Scenario: Fresh defaults

- **WHEN** the settings document does not mention either key
- **THEN** reading settings returns `conventionalCommits: true` and `keepAChangelog: true`

#### Scenario: Persisting a switch

- **WHEN** `set` is called with key `keepAChangelog` and value `false`
- **THEN** the saved document records `false` and the answer carries the updated settings

#### Scenario: Invalid value

- **WHEN** `set` is called with key `conventionalCommits` and value `"yes"` or `1`
- **THEN** the route answers `invalid-value` and the stored settings are unchanged

### Requirement: AGENTS.md maintenance switch is a validated boolean enabled by default

The settings document SHALL carry `autoAgentsMd` as a boolean, read as `true` when absent or invalid. The settings route SHALL accept only a boolean for that key, rejecting any other value with `invalid-value` and leaving storage unchanged; the read action and every settings write SHALL return the effective value.

#### Scenario: Default enabled

- **WHEN** the settings document does not mention `autoAgentsMd`
- **THEN** reading settings returns `autoAgentsMd: true`

#### Scenario: Persisting the switch

- **WHEN** `set` is called with key `autoAgentsMd` and value `false`
- **THEN** `false` is saved and the answer carries the updated settings

#### Scenario: Invalid value

- **WHEN** `set` is called with key `autoAgentsMd` and value `"yes"` or `0`
- **THEN** the route answers `invalid-value` and the stored settings are unchanged
