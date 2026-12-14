# Proposal

## Why

Users need standing instructions that apply globally or to one project, but today they must hand-edit files and there is no GUI entry. DSH already loads `AGENTS.md`, but the user asked for plugin-owned rules injected through the system prompt, so rules can be edited without touching `AGENTS.md`.

## What Changes

- Add a plugin-owned rules store at `~/.dsh/hiss-rules.json` with a global rule and per-workspace project rules.
- Register two system-prompt sections, `hiss-rules:global` and `hiss-rules:project`, with literal text (`interpolate: false`).
- Add a left-sidebar global panel row `全局设定 / Global settings` that edits the global rule.
- Add a `项目设定 / Project settings` item to the workspace context menu; it opens a dialog that edits that workspace's project rule.
- Extend the existing same-origin settings route with `read-rules` and `write-rules` actions.
- Keep the existing automatic-initialization Settings section unchanged.

## Capabilities

### New Capabilities

- `plugin-rules`: plugin-owned global and project rules, their GUI entry points, and their system-prompt injection.

### Modified Capabilities

None.

## Impact

- `lib/setup/rules.js`, `lib/setup/index.js`, `lib/client.js`, locale dictionaries, tests and documentation.
- No new package export, bundle row, peer dependency or dependency.
- No writes to `AGENTS.md` or any project file; native `AGENTS.md` loading remains independent.
