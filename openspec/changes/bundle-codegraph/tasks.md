# Tasks

## 1. Lock bundled CodeGraph contracts with failing tests

- [x] 1.1 Add `dsh-hiss-plugins/test/codegraph/cli.test.js` covering bundled executable resolution independent of `PATH`, quoted command construction, platform-missing diagnostics, and the bundled init command.
- [x] 1.2 Add `dsh-hiss-plugins/test/codegraph/index.test.js` covering bundled MCP config, manager registration, direct MCP-client fallback, collision fallback with guidance, and missing-index guidance using the bundled command; update manifest and setup assertions.

## 2. Add the bundled CodeGraph dependency and resolver

- [x] 2.1 Add pinned `@colbymchenry/codegraph@1.6.7` direct dependency and `@deepseek-ai/dsh-mcp-client` peer/dev dependency; install and update the lockfile.
- [x] 2.2 Implement `lib/codegraph/cli.js` and switch `lib/setup/plan.js` auto-init to the bundled command; verify CLI resolution with an empty `PATH`.

## 3. Mount bundled CodeGraph MCP and guidance

- [x] 3.1 Implement `lib/codegraph/index.js` with manager registration, direct `dsh-mcp-client` fallback, collision fallback namespace, failure containment, and dynamic workspace guidance.
- [x] 3.2 Call `applyCodegraph` from the carrier row and update client setting copy; make focused tests pass.

## 4. Update documentation and notices

- [x] 4.1 Update `README.md`, `dsh-hiss-plugins/README.md`, `AGENTS.md`, `THIRD_PARTY_NOTICES.md`, and the sync notice generator for bundled CodeGraph.

## 5. Verify

- [x] 5.1 Run the complete offline test suite and `pnpm check:upstream`.
- [x] 5.2 Run the real packed-profile smoke with external `codegraph` present and confirm bundled MCP startup succeeds; validate the OpenSpec change with `openspec validate bundle-codegraph --strict`.
