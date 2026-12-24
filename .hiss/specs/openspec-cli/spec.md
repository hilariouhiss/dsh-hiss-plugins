# openspec-cli Specification

## Purpose

Defines the first-party `hiss-cli` command line the plugin ships: which commands exist, the on-disk `.hiss/` contract it reads and writes, the shape of its answers and errors, and its independence from third-party packages.

## Requirements

### Requirement: The CLI implements one fixed command set

The `hiss-cli` CLI SHALL implement `init`, `context`, `list`, `show`, `status`, `instructions`, `new change`, `validate`, `archive`, `sync specs`, and `version`. Any other command SHALL return a usage error naming `hiss-cli`, a non-zero exit status, and change nothing. It SHALL NOT implement stores, worksets, lifecycle hooks, presets, feedback, dashboards, or configuration profiles.

#### Scenario: Known command

- **WHEN** a supported command is run with valid arguments in a project that has a `.hiss/` root
- **THEN** the command answers and exits zero

#### Scenario: Unknown command

- **WHEN** an unsupported command such as `openspec store list` is run
- **THEN** the CLI prints `hiss-cli` usage, names the supported commands, changes nothing, and exits non-zero

### Requirement: The CLI keeps the existing on-disk contract

The CLI SHALL read and write this layout: `.hiss/config.yaml`, `.hiss/specs/<capability>/spec.md`, `.hiss/changes/<name>/` with `.hiss.yaml`, `proposal.md`, `design.md`, `tasks.md` and `specs/<capability>/spec.md`, and `.hiss/changes/archive/<YYYY-MM-DD>-<name>/`. It SHALL work on trees that lack optional files, and SHALL NOT read or write the former `openspec/` directory or `.openspec.yaml` metadata.

#### Scenario: Project tree

- **WHEN** the CLI runs in a project with a `.hiss/` tree
- **THEN** it lists, shows, validates and archives that tree

#### Scenario: New change scaffold

- **WHEN** `new change <name>` runs
- **THEN** the change directory exists with a `.hiss.yaml` recording the schema and creation date, and no artifact file is written

#### Scenario: Former layout is not recognized

- **WHEN** a directory contains only the former `openspec/` tree
- **THEN** read commands report that no root exists and create nothing

### Requirement: Root resolution never creates a root as a side effect

The CLI SHALL resolve the nearest ancestor directory that contains `.hiss/` and report it in every `--json` answer. When no root exists, it SHALL answer with a machine-readable error that states how to recover and exit non-zero. Only `init` SHALL create a root.

#### Scenario: Root found

- **WHEN** `context --json` runs inside a project with a `.hiss/` root
- **THEN** the answer names the root path

#### Scenario: No root

- **WHEN** a read command runs in a directory with no `.hiss/` root
- **THEN** the CLI reports that no root exists, states that `hiss-cli init` creates one, creates nothing, and exits non-zero

### Requirement: Status and instructions describe the artifact graph

`status --json` SHALL report the change root, the planning home, each artifact's output path, status and unmet dependencies, and which artifacts implementation requires. `instructions <artifact> --change <name> --json` SHALL report the template, the instruction, applicable rules, project context, the resolved output path, completed dependencies and unlocked artifacts, for each artifact plus `create`, `apply` and `archive`.

#### Scenario: Artifact blocked by a missing dependency

- **WHEN** `status --json` runs for a change that has a proposal but no specs
- **THEN** the specs artifact is reported as blocked and names its missing dependency

#### Scenario: Artifact instructions

- **WHEN** `instructions tasks --change <name> --json` runs for a change with proposal, specs and design
- **THEN** the answer carries the tasks template, the instruction, the resolved output path and the completed dependencies

### Requirement: Validation reports structural issues

`validate` SHALL check that every requirement has a heading, normative wording and at least one scenario, that each scenario has a trigger and an outcome, that delta files use only the supported section headers, and that a new capability's delta states a purpose. `--strict` SHALL additionally enforce the documented length limits. Errors SHALL produce a non-zero exit status.

#### Scenario: Malformed scenario

- **WHEN** a delta contains a scenario without an outcome
- **THEN** validation reports the file, the requirement and the scenario, and exits non-zero

#### Scenario: Clean change

- **WHEN** `validate <name>` runs on a change whose artifacts are well formed
- **THEN** it reports no errors and exits zero

### Requirement: Archive and sync merge deltas into main specs

`archive <name>` SHALL move the change to `.hiss/changes/archive/<YYYY-MM-DD>-<name>/` and merge its delta specs into `.hiss/specs/`. `sync specs` SHALL perform the same merge without moving the change. A merge SHALL apply added, modified, removed and renamed requirements, SHALL write a new capability's purpose, SHALL leave unrelated main-spec content untouched, and SHALL remove a main spec only when the change declares `retire_capabilities: true` and the spec has no other authored content.

#### Scenario: Archive a completed change

- **WHEN** `archive <name>` runs on a change with delta specs
- **THEN** the change directory moves under the archive path and each main spec contains the merged requirements

#### Scenario: Sync without archiving

- **WHEN** `sync specs` runs on a change with delta specs
- **THEN** the main specs are updated and the change directory stays in place

#### Scenario: Unrelated main-spec content

- **WHEN** a merge runs against a main spec that has sections the delta does not mention
- **THEN** those sections are preserved

### Requirement: The CLI has no third-party dependency and never networks

The CLI SHALL run on the host's Node runtime using only built-in modules, SHALL NOT read `PATH` for another OpenSpec or hiss-cli installation, and SHALL NOT access the network. `version` SHALL report the plugin's own version.

#### Scenario: Empty PATH

- **WHEN** the CLI runs with an empty `PATH`
- **THEN** it behaves identically and no other installation is consulted

#### Scenario: Version

- **WHEN** `version` runs
- **THEN** it prints the plugin package's version

### Requirement: Configuration is read from a documented subset

The CLI SHALL read `schema`, `skillsScope`, `context`, `rules` and `operations` from `.hiss/config.yaml`, and `schema`, `created`, `skip_specs` and `retire_capabilities` from a change's `.hiss.yaml`. An unsupported schema or unsupported configuration syntax SHALL produce an error that names the file and the key.

#### Scenario: Per-artifact rules

- **WHEN** `instructions <artifact> --json` runs in a project whose configuration declares rules for that artifact
- **THEN** the answer's rules contain them

#### Scenario: Unsupported schema

- **WHEN** the configuration declares a schema the CLI does not implement
- **THEN** the CLI reports the file and the schema name and exits non-zero

### Requirement: Initialization creates a self-ignoring .hiss directory

`hiss-cli init` SHALL create `.hiss/` with `config.yaml`, `specs/`, `changes/` and `changes/archive/`, and SHALL write `.hiss/.gitignore` containing `*` so the directory ignores itself. It SHALL NOT modify the project root `.gitignore`. Re-running `init` on an already-initialized root SHALL leave every existing file, including an existing `.hiss/.gitignore`, untouched.

#### Scenario: Fresh initialization

- **WHEN** `hiss-cli init` runs in a directory without `.hiss/`
- **THEN** `.hiss/config.yaml` and `.hiss/.gitignore` exist, the `.gitignore` content is `*`, and the project root `.gitignore` is unchanged or absent

#### Scenario: Already initialized

- **WHEN** `hiss-cli init` runs in a directory whose `.hiss/config.yaml` exists
- **THEN** it reports the root as already initialized and writes nothing
