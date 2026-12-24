# Proposal

## Why

The plugin's CodeGraph initialization currently runs the bare `codegraph` command from `PATH`, and its CodeGraph tools come only from an external MCP server. A missing, different, or broken external CodeGraph therefore changes or disables plugin behavior. The plugin should carry a pinned CodeGraph runtime and use it regardless of external installations.

## What Changes

- Declare `@colbymchenry/codegraph@1.6.7` as a direct plugin dependency so installation brings the matching platform bundle into the plugin's own dependency tree.
- Resolve the bundled platform executable and its flags from the plugin package location, never through `PATH`, a global install, or the CodeGraph network self-heal path.
- Mount a carrier-owned CodeGraph MCP server from the bundled executable, using the `codegraph` namespace when available and a documented bundled fallback namespace when an external server already occupies `codegraph`.
- Add short CodeGraph guidance that names the active bundled tool, the current workspace `projectPath`, and the bundled initialization command for an unindexed project.
- Make the carrier's automatic CodeGraph initialization use the same bundled executable.
- Add tests for bundled resolution without `PATH`, MCP registration and collision handling, auto-init command construction, dependency metadata, notices, and documentation.

## Capabilities

### New Capabilities

- `bundled-codegraph`: Carrier-owned bundled CodeGraph executable, MCP tool registration, guidance, and initialization that never depend on or fall back to an external CodeGraph.

### Modified Capabilities

None.

## Impact

- `dsh-hiss-plugins/package.json`, lockfile, `dsh-hiss-plugins/lib/index.js`, new `dsh-hiss-plugins/lib/codegraph/`, `dsh-hiss-plugins/lib/setup/plan.js`
- Carrier guidance, client setting copy, tests, notices, and documentation
- Adds runtime dependency `@colbymchenry/codegraph@1.6.7` and host peer/dev dependency `@deepseek-ai/dsh-mcp-client`; keeps five top-level rows and four feature switches
