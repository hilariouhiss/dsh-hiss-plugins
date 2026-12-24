# Spec Delta

## MODIFIED Requirements

### Requirement: The plugin contributes a settings page and no Plugins-page tab

The plugin SHALL contribute one Settings section labeled `dsh-hiss-work` that carries the project-initialization mode, the Subagent combined-report ratio and profile list, the global and project rule editors, and an extras group with two checkbox switches: `Conventional Commits` for `conventionalCommits` and `Keep a Changelog` for `keepAChangelog`. It SHALL NOT contribute a tab to the Plugins page.

#### Scenario: Settings page content

- **WHEN** the user opens the `dsh-hiss-work` settings section
- **THEN** the initialization mode, the Subagent settings, both rule editors and the two convention switches are present

#### Scenario: Toggling a convention switch

- **WHEN** the user changes one of the two switches
- **THEN** the page saves that boolean through the settings route, disables the control while the save is pending, shows the saved response, and keeps the previous value with a failure message when the save fails

#### Scenario: Plugins page

- **WHEN** the user opens the Plugins page
- **THEN** this plugin contributes no tab of its own

## ADDED Requirements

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
