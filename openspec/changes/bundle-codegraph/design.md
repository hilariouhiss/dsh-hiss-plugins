# Design

## Context

The carrier row owns CodeGraph initialization but launches `codegraph` from `PATH`. The old CodeGraph plugin launched `codegraph serve --mcp` from `PATH` through `@deepseek-ai/dsh-mcp-client`; it was removed earlier but its guidance shape is useful. The web profile also commonly configures an external `mcp-server-codegraph` row, and this machine has a global `@colbymchenry/codegraph@1.6.7`. CodeGraph's npm package installs its platform runtime through optional dependencies (`@colbymchenry/codegraph-<platform>-<arch>@1.6.7`), which carries a self-contained Node runtime and language assets.

## Goals / Non-Goals

**Goals:**

- Install CodeGraph as part of the plugin's dependency tree on each supported platform.
- Always launch the plugin's own resolved executable for MCP and initialization.
- Keep CodeGraph tools available with or without `mcpManager`, and keep the `codegraph` tool namespace when possible.
- Do not fail carrier activation when CodeGraph cannot start.

**Non-Goals:**

- Adding a sixth top-level row or fifth feature switch; the carrier owns CodeGraph.
- Replacing the CodeGraph MCP server protocol with a custom tool implementation.
- Modifying or uninstalling external CodeGraph binaries, global packages, or profile MCP server rows.
- Changing auto-init defaults, sandbox policy, locks, or existing CodeGraph index formats.
- Updating workflow triage prompts; the separate `integrate-codegraph-ponytail-into-workflow` change owns that integration.

## Decisions

### Depend on the pinned upstream npm package

Add `"@colbymchenry/codegraph": "1.6.7"` to the plugin's direct `dependencies`. Its optional platform packages are selected by npm/pnpm during installation, so the repository avoids committing a 277 MB single-platform binary while the installed plugin remains self-contained across platforms. The package manager's existing lockfile pins the transitive platform package.

### Resolve the platform launcher without PATH or self-heal

`lib/codegraph/cli.js` resolves `@colbymchenry/codegraph/package.json` from the plugin module, then resolves the matching `@colbymchenry/codegraph-<platform>-<arch>` package from that package's own dependency context. On Windows it returns the platform package's `node.exe` plus `--liftoff-only --disable-warning=ExperimentalWarning --max-semi-space-size=16` and `lib/dist/bin/codegraph.js`; elsewhere it returns the platform package's `bin/codegraph`. It validates file existence and throws a clear error when the platform package is absent. It never reads `PATH`, never uses the main package's network self-heal shim, and never falls back to an external binary. A shell-ready `codegraphCommand(args)` quotes the resolved executable and arguments for auto-init, mirroring `openspec-cli.js`.

### Mount through the manager when present, otherwise direct MCP client

Add `@deepseek-ai/dsh-mcp-client` to peerDependencies (`^0.3.0-rc.1`) and devDependencies (exact `0.3.0-rc.1`). In `applyCodegraph(ctx)`:

1. If `ctx.mcpManager` / `ctx.get("mcpManager")` exposes `register`, call `register("codegraph", codegraphManagerEntry())`. The managed entry launches the bundled executable with `serve --mcp --no-telemetry`, `cwd` set to `process.cwd()`, and a 120 s tool timeout.
2. If registration reports a name collision, try the same entry under `codegraph_bundled` and update guidance to that namespace. External servers are never inspected for commands or launched.
3. If no manager service is present, call `ctx.plugin({ inject: mcpClientInject, apply: mcpClientApply }, codegraphConfig())` with a fully resolved rc.1-compatible config, mounting `mcp__codegraph__codegraph_explore` directly.
4. Log any preparation/registration failure without throwing out of carrier activation.

Because the carrier row appears before profile-inserted MCP server rows in the composed profile, registration normally claims `codegraph` first. A configured or earlier external server yields the deterministic fallback namespace instead of a startup failure or external execution.

### Guidance is dynamic and names the bundled path

Keep a `codegraph:guidance` section (order 100). Its text function reads the active server namespace from carrier state and the session workspace from `context.scope.session.header.cwd` (falling back to `process.cwd()`). It tells the model to use the active bundled tool, pass the workspace as `projectPath`, and, when `.codegraph/` is missing, shows the bundled `init -y` command produced by `codegraphCommand`. If the namespace fell back, guidance names `mcp__codegraph_bundled__codegraph_explore` explicitly. This replaces the old bare `codegraph init -y` advice without changing workflow prompt ownership.

### Reuse one bundled command for auto-init

`lib/setup/plan.js` builds `INIT_COMMANDS.codegraph` with `codegraphCommand(["init", "-y"])`. The existing planning, settings, artifact probe, lock, sandbox, and executor path remain unchanged; tests assert the planned command carries the bundled executable path.

### Documentation and provenance

Update package/root READMEs, `AGENTS.md`, client setting copy, and `THIRD_PARTY_NOTICES.md` (and the notice generator in `scripts/sync-upstream.mjs` so an OpenSpec sync does not erase the CodeGraph notice). Keep five top-level rows and four switches; no profile migration needed.

## Risks / Trade-offs

- Plugin install downloads a large platform bundle (~277 MB unpacked) -> Accepted for a true bundled CodeGraph; platform optional dependencies avoid shipping every platform; installation network cost is documented.
- Load order decides who gets `codegraph` when an external server row also exists -> Carrier rows precede profile-inserted rows in normal profiles; when an external server wins, bundled fallback namespace plus guidance still makes the bundled server available without launching external.
- MCP server starts even if `.codegraph/` is absent -> CodeGraph supports per-call `projectPath` and guidance covers initialization; auto-init remains opt-in for background indexing.
- Two CodeGraph MCP servers can coexist in fallback mode -> Guidance names the bundled fallback tool and never treats the external tool as the plugin's; fully hiding another plugin's tools would require mutating foreign configuration and is out of scope.
- Host `dsh-mcp-client` API is a peer contract -> Pin the host generation, validate config in unit tests, and run real-profile smoke.

## Migration Plan

No persisted state migration. Installing the updated package fetches the CodeGraph dependency and platform bundle; carrier activation mounts it. Rollback removes the dependency and CodeGraph module and restores the bare-command initialization. External installations are untouched.
