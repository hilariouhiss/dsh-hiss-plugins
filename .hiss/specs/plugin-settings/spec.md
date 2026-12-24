# plugin-settings Specification

## Purpose

Defines the plugin's own settings surface — which page and route exist, what the persisted settings document contains, how a legacy document is still read, and which project paths the plugin owns.

## Requirements

### Requirement: The plugin contributes a settings page and no Plugins-page tab

The plugin SHALL contribute one Settings section labeled `dsh-hiss-work` that carries the project-initialization mode, the Subagent combined-report ratio and profile list, and the global and project rule editors. It SHALL NOT contribute a tab to the Plugins page.

#### Scenario: Settings page content

- **WHEN** the user opens the `dsh-hiss-work` settings section
- **THEN** the initialization mode, the Subagent settings and both rule editors are present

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
