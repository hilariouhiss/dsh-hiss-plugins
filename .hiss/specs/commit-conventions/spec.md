# commit-conventions Specification

## Purpose

Defines the opt-out commit-convention add-on: rules and skills for Conventional Commits 1.0.0 and Keep a Changelog 1.1.0, a deterministic `hiss-check` validator, and the managed git `commit-msg` hook that enforces conventional commit messages while the option is enabled.

## Requirements

### Requirement: Two switches gate the add-on live

The plugin SHALL treat `conventionalCommits` and `keepAChangelog` as two independent switches, both effective when enabled and inert when disabled. Changing either switch SHALL change the next prompt assembly, the model-invocable skill catalog and the managed-hook state without restarting DSH.

#### Scenario: Defaults enable both

- **WHEN** the settings document has no value for either switch
- **THEN** both convention rules, both skills and the managed commit hook are active

#### Scenario: Switching off one side only

- **WHEN** the user disables `keepAChangelog` while `conventionalCommits` stays enabled
- **THEN** only the changelog rule and `keep-a-changelog` skill become inactive while the commit rule, `conventional-commits` skill and managed hook stay active

### Requirement: Conventional Commits rule is injected while enabled

While `conventionalCommits` is enabled, the plugin SHALL contribute a stable `hiss-work:conventional-commits` system-prompt section stating that git commit messages follow Conventional Commits 1.0.0: `<type>[optional scope][!]: <description>`, `feat` for features and `fix` for fixes, optional body after a blank line, and breaking changes marked by `!` or a `BREAKING CHANGE:` footer. Disabled, the section SHALL contribute no text.

#### Scenario: Rule text while enabled

- **WHEN** a prompt is assembled with `conventionalCommits` enabled
- **THEN** the `hiss-work:conventional-commits` section names the header shape, `feat`, `fix`, the blank line before a body, and both breaking-change markers

#### Scenario: Rule text while disabled

- **WHEN** a prompt is assembled with `conventionalCommits` disabled
- **THEN** the `hiss-work:conventional-commits` section is empty

### Requirement: Keep a Changelog rule is injected while enabled

While `keepAChangelog` is enabled, the plugin SHALL contribute a stable `hiss-work:keep-a-changelog` system-prompt section stating that the project keeps `CHANGELOG.md` per Keep a Changelog 1.1.0: an `Unreleased` section at the top, human-readable entries grouped under `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`, version headings with ISO dates, newest first, and an entry for every notable user-visible change. Disabled, the section SHALL contribute no text.

#### Scenario: Rule text while enabled

- **WHEN** a prompt is assembled with `keepAChangelog` enabled
- **THEN** the `hiss-work:keep-a-changelog` section names `CHANGELOG.md`, `Unreleased`, all six change types, ISO dates and newest-first order

#### Scenario: Rule text while disabled

- **WHEN** a prompt is assembled with `keepAChangelog` disabled
- **THEN** the `hiss-work:keep-a-changelog` section is empty

### Requirement: Convention skills are registered only while their switch is on

The plugin SHALL register `conventional-commits` as a model-invocable, not user-invocable skill while `conventionalCommits` is enabled and `keep-a-changelog` the same while `keepAChangelog` is enabled. Each skill SHALL describe the corresponding specification's rules, when to load it, the `hiss-check` validator usage, and the managed hook. No host slash command SHALL be added. Disabling a switch SHALL remove its skill from the catalog; re-enabling SHALL restore it.

#### Scenario: Catalog with defaults

- **WHEN** a session lists model-invocable skills with both switches enabled
- **THEN** `conventional-commits` and `keep-a-changelog` are listed with model invocation only and neither is a host command

#### Scenario: Catalog after disabling

- **WHEN** `conventionalCommits` is disabled
- **THEN** `conventional-commits` is no longer listed and `keep-a-changelog` remains

### Requirement: hiss-check validates commit messages deterministically

The package SHALL ship `hiss-check`. `hiss-check commit-msg <file>` SHALL accept `<type>[(scope)][!]: <description>` with a lowercase type from `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, a non-empty description, an optional body after a blank line, and `BREAKING CHANGE:`/`BREAKING-CHANGE:` footers. `Merge`, `Revert "`, `fixup!`, `squash!` and `amend!` headers SHALL pass. Failures exit 1 naming the line; `--json` prints a machine-readable result.

#### Scenario: Valid messages

- **WHEN** `hiss-check commit-msg` runs on `feat(parser): add arrays`, `fix!: drop old flag` or a message with a blank line, body and `BREAKING CHANGE: reason` footer
- **THEN** it exits 0

#### Scenario: Invalid header

- **WHEN** the header is `update stuff`, `feat add arrays`, `feat: ` or uses an unknown type such as `feet: x`
- **THEN** the command names the offending line, explains the expected shape, and exits 1

#### Scenario: Missing blank line before the body

- **WHEN** a second non-empty line follows the header without an intervening blank line
- **THEN** the command reports the missing blank line and exits 1

#### Scenario: Auto-generated headers pass

- **WHEN** the message header is `Merge branch 'main'`, `Revert "feat: x"`, `fixup! feat: x` or `squash! fix: y`
- **THEN** the command exits 0

#### Scenario: Weakened toggle passes every message

- **WHEN** `conventionalCommits` is false in the effective settings
- **THEN** `hiss-check commit-msg` exits 0 without validating

### Requirement: hiss-check validates changelog structure

`hiss-check changelog [path]` SHALL validate the Keep a Changelog structure of the file: a `# Changelog` title; `## [Unreleased]` or `## [<semver>] - <YYYY-MM-DD>` headings with optional `[YANKED]`; real ISO dates; only `### Added|Changed|Deprecated|Removed|Fixed|Security` sections, each with at least one bullet; no duplicate type or version; released versions newest first after it; link definitions allowed last. Violations exit 1 naming the line; `--json` prints a machine-readable result.

#### Scenario: Valid changelog

- **WHEN** the file has a `# Changelog` title, `## [Unreleased]`, a `## [1.2.0] - 2026-01-02` section with `### Added` bullets and link definitions
- **THEN** the command exits 0

#### Scenario: Unknown change type

- **WHEN** a version uses `### Misc` or an empty `### Fixed` section
- **THEN** the command names the line and exits 1

#### Scenario: Bad version or date

- **WHEN** a heading uses a non-semver version, a non-ISO date or a non-existent date such as `2026-02-30`
- **THEN** the command names the heading and exits 1

### Requirement: Managed commit-msg hook blocks non-conforming commits

While `conventionalCommits` is enabled, the plugin SHALL install or update a managed `commit-msg` hook in the effective hooks directory (`git rev-parse --git-path hooks`, honoring worktrees and `core.hooksPath`) of every open session's git project: at activation, on each new agent, and when switched on. The hook runs `hiss-check commit-msg` by absolute paths, exits non-zero on invalid messages so git aborts, and exits 0 while the switch is off.

#### Scenario: Fresh repository with defaults

- **WHEN** a session opens in a git repository while `conventionalCommits` is enabled (default)
- **THEN** the effective hooks directory contains an executable `commit-msg` marked as managed, a commit with `update stuff` is rejected, and a commit with `feat: x` succeeds

#### Scenario: Already managed hook is refreshed

- **WHEN** a managed hook file differs from the current template
- **THEN** the plugin rewrites it and it keeps the managed marker

### Requirement: Hook installation never clobbers foreign hooks or non-git directories

A `commit-msg` hook without the plugin's managed marker SHALL never be overwritten, modified or deleted; the plugin SHALL keep it and log one warning. Directories outside any git repository SHALL be skipped silently. Failures to write or remove a hook SHALL be logged and SHALL NOT fail the plugin or the session.

#### Scenario: Foreign hook preserved

- **WHEN** a repository already has a user `commit-msg` hook
- **THEN** the plugin leaves its bytes untouched and logs a warning instead of installing

#### Scenario: Non-git workspace

- **WHEN** the session working directory is not inside a git repository
- **THEN** no hook is written and no warning is raised

### Requirement: Managed hook follows the switch

Turning `conventionalCommits` off SHALL remove the managed `commit-msg` hook from the open sessions' repositories, deleting only files that carry the managed marker and leaving foreign hooks alone. A managed hook that remains in another repository SHALL still pass every commit while the switch is off because the validator consults the saved setting.

#### Scenario: Switch off removes the managed hook

- **WHEN** the user disables `conventionalCommits` while a session is open in a repository with the managed hook
- **THEN** the managed hook file is removed and a non-conventional commit succeeds

#### Scenario: Stale managed hook passes while off

- **WHEN** a managed hook remains in a repository whose setting is now off
- **THEN** git commit succeeds for a non-conventional message

### Requirement: hiss-check runs with built-ins only and never networks

`hiss-check` SHALL run on the host Node runtime with built-in modules only, SHALL NOT consult `PATH` for another validator, and SHALL NOT access the network. Its answers SHALL be stable text by default and a JSON object with `ok` and `errors` under `--json`.

#### Scenario: Offline run

- **WHEN** `hiss-check` runs with an empty `PATH`
- **THEN** it behaves identically to a normal run
