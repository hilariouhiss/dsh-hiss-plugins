# Spec Delta

## MODIFIED Requirements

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
