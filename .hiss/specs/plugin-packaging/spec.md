# plugin-packaging Specification

## Purpose

Defines the published identity of the plugin package, the loader rows and export surface it contributes to a DSH profile, which third-party packages it may depend on, and the in-repo upstream baselines with their sync contract.

## Requirements

### Requirement: The package is published as one always-on plugin

The package SHALL be published as `dsh-hiss-work` and SHALL contribute exactly one top-level loader row named `dsh-hiss-work`. It SHALL NOT contribute feature rows, feature subpath exports, or a `cordis:group`.

#### Scenario: Profile lists the plugin rows

- **WHEN** a profile with the bundle installed lists its plugin rows
- **THEN** exactly one row from this package appears, with module name `dsh-hiss-work`

#### Scenario: Old feature rows are gone

- **WHEN** a profile carries an override for a former `dsh-hiss-plugins` feature row
- **THEN** that override addresses no entry and the plugin still loads with all features active

### Requirement: Only the pinned CodeGraph package is a third-party runtime dependency

The package SHALL declare host packages as peers and SHALL declare no third-party runtime dependency other than the pinned CodeGraph package. The CLI it runs, published as the `hiss-cli` bin, SHALL be first-party code shipped inside the package with no third-party dependency of its own, not an installed or global CLI.

#### Scenario: Manifest dependencies

- **WHEN** the published manifest is inspected
- **THEN** its `dependencies` contain only the pinned CodeGraph package and no host package

#### Scenario: hiss-cli runs from the package

- **WHEN** the model runs the `hiss-cli` command the plugin advertises
- **THEN** the command executes the CLI entry inside the installed package without consulting `PATH`

#### Scenario: No third-party OpenSpec code ships

- **WHEN** the packed package is inspected
- **THEN** it contains no third-party OpenSpec package tree and the CLI entry resolves only first-party modules

### Requirement: Upstream baselines live in the repository and are not runtime skills

The package SHALL keep a verbatim baseline of every third-party skill it derives from under `upstream/<source>/<name>/`, and SHALL NOT register any baseline as a runtime skill. The lock file SHALL record, per source, the pinned version or commit and, per skill, the baseline hash and the derived hash.

#### Scenario: Baselines are shipped but inert

- **WHEN** the plugin registers its runtime skills
- **THEN** no registered skill resolves to a path under `upstream/`

#### Scenario: Lock covers baselines and derived skills

- **WHEN** the offline upstream check runs
- **THEN** it verifies every baseline hash and every derived hash against the lock file

### Requirement: Upstream sync refreshes baselines and reports what needs porting

The sync entry point SHALL refresh one source's baseline from its pinned upstream, using a temporary directory outside the package, and SHALL report every derived skill whose baseline changed. It SHALL NOT rewrite a derived skill automatically. A running plugin SHALL never download or upgrade anything.

#### Scenario: Upstream skill changed

- **WHEN** a source is synced to a newer upstream revision that changed one baseline skill
- **THEN** the sync reports that derived skill as needing porting and leaves its derived files unchanged

#### Scenario: Runtime stays offline

- **WHEN** the plugin loads, registers skills, or runs a command
- **THEN** it performs no network access for upstream content
