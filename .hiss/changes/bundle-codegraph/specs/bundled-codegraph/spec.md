# Spec Delta

## Purpose

Define how the plugin ships, resolves, mounts, and initializes its own CodeGraph runtime so CodeGraph-backed tools and indexing use the bundled executable regardless of external CodeGraph installations.

## ADDED Requirements

### Requirement: CodeGraph resolves only from the plugin dependency tree

The plugin SHALL ship a pinned `@colbymchenry/codegraph` dependency and resolve its platform executable from the plugin's own installed package tree. It MUST NOT resolve or launch a bare `codegraph` from `PATH`, a global package, or another external location, and MUST NOT download a platform bundle at runtime.

#### Scenario: External CodeGraph exists on PATH

- **WHEN** a different or broken `codegraph` executable is on `PATH`
- **THEN** the plugin launches its own bundled CodeGraph executable and ignores the executable on `PATH`

#### Scenario: Bundled CLI runs with an empty PATH

- **WHEN** the plugin's bundled CodeGraph CLI is invoked with `PATH` empty
- **THEN** it reports its pinned version successfully from the plugin dependency tree

#### Scenario: Matching platform bundle is missing

- **WHEN** the plugin's CodeGraph dependency has no installed platform bundle for the current platform and architecture
- **THEN** resolution fails with a clear diagnostic naming the missing platform package and does not fall back to an external executable or network download

### Requirement: Carrier mounts the bundled CodeGraph MCP server

The carrier row SHALL register a stdio CodeGraph MCP server launched with the bundled executable whenever its dependencies allow it. With the MCP manager active it SHALL register through `ctx.mcpManager` under `codegraph`; without the manager it SHALL mount the host MCP client directly with the same bundled configuration.

#### Scenario: Default registration

- **WHEN** the carrier row activates and the `codegraph` server name is available
- **THEN** the bundled server is registered as `codegraph` and exposes the `mcp__codegraph__codegraph_explore` tool namespace

#### Scenario: No MCP manager

- **WHEN** the carrier row activates in a profile without `mcpManager`
- **THEN** it mounts the MCP client directly using the bundled executable and the same `codegraph` namespace

#### Scenario: Bundled server cannot be prepared

- **WHEN** bundled CodeGraph resolution or server registration fails
- **THEN** the failure is logged without crashing the carrier row and no external CodeGraph executable is used as a substitute

### Requirement: External CodeGraph cannot displace bundled CodeGraph

The carrier SHALL prefer the `codegraph` namespace for its bundled server. If an external server already occupies that name, the carrier SHALL register its bundled server under the fallback namespace `codegraph_bundled` and guide the model to the actual bundled tool name. It MUST never launch or use the external server's executable.

#### Scenario: External server already occupies codegraph

- **WHEN** the MCP manager refuses registration of `codegraph` because another server owns that name
- **THEN** the carrier registers its bundled server as `codegraph_bundled`, logs the fallback, and guidance names `mcp__codegraph_bundled__codegraph_explore`

#### Scenario: External configuration is not treated as a fallback

- **WHEN** the bundled executable is unavailable
- **THEN** the carrier does not start or call an external CodeGraph CLI or MCP server

### Requirement: CodeGraph guidance targets the bundled tool and workspace

The carrier SHALL inject a CodeGraph guidance section that names the active bundled tool namespace, tells the model to pass the current session workspace as `projectPath`, and states that an unindexed workspace uses the bundled initialization command. The guidance text MUST NOT require a globally installed `codegraph` command.

#### Scenario: Indexed workspace guidance

- **WHEN** a session with cwd `C:/project` assembles its prompt and that workspace has a `.codegraph/` directory
- **THEN** guidance names the active bundled tool, includes `C:/project` as the `projectPath`, and omits the missing-index instruction

#### Scenario: Missing workspace index guidance

- **WHEN** the session workspace has no `.codegraph/` directory
- **THEN** guidance includes the bundled initialization command for `init -y` rather than a bare `codegraph init -y`

### Requirement: Automatic initialization uses the bundled executable

The carrier's automatic CodeGraph initialization SHALL run the bundled CodeGraph executable with `init -y`. The existing `autoInitCodegraph` setting, artifact check, sandbox policy, cross-process lock, and background execution behavior SHALL remain unchanged.

#### Scenario: CodeGraph auto-init plans the bundled command

- **WHEN** `autoInitCodegraph` is enabled and the project lacks `.codegraph/`
- **THEN** the planned CodeGraph command starts with the resolved bundled executable path rather than a bare `codegraph` command

### Requirement: Dependency metadata and notices record bundled CodeGraph

The package manifest SHALL pin `@colbymchenry/codegraph` directly and keep host packages in peer and dev dependencies. Third-party notices SHALL identify the bundled CodeGraph runtime and its MIT license.

#### Scenario: Manifest and notice inspection

- **WHEN** the package manifest and third-party notices are inspected
- **THEN** `@colbymchenry/codegraph` is a direct dependency pinned to `1.6.7`, `@deepseek-ai/dsh-mcp-client` is peer/dev only, and the notices identify CodeGraph as bundled MIT software
