# Design

## Context

See proposal.md - Why. The carrier row already owns the settings route and browser half; existing features register prompt sections directly. DSH's `systemPrompt` section text may be a synchronous callback of `AssembleContext`, which exposes `session`; see the installed `dsh-system-prompt` contract.

## Goals / Non-Goals

**Goals:**

- Keep global and project rules in one plugin-owned store, editable without touching `AGENTS.md`.
- Inject rules through stable system-prompt sections that refresh on the next assembly.
- Add the requested sidebar panel and workspace-menu dialog without a new bundle row.

**Non-Goals:**

- Native `AGENTS.md` integration, project-local rule files, structured rule lists, remote execution hosts, conflict detection, or a separate Plugins switch.

## Decisions

### Store

Use `~/.dsh/hiss-rules.json` with `{ global: string, projects: Record<workspacePath, string> }`. This matches the existing `hiss-plugins.json` / `hiss-mcp.json` owner pattern and lets the prompt callback read one in-memory snapshot without asynchronous file I/O. Alternatives: two Markdown files (more refresh/caching work), per-workspace files (project portability but more paths), or settings entries (system prompt callback cannot await settings reads).

Project keys are canonical workspace paths. The prompt resolves the longest path containing the session working directory, so nested workspaces select the most specific rule. A workspace path is resolved on the host through `workspaceRegistry.get(workspaceId)`; the client never supplies an arbitrary path.

### Prompt sections

Register `hiss-rules:global` (order 6) and `hiss-rules:project` (order 7) from the carrier row, after the adoption sections (order 5). Both use `interpolate: false` so user text is literal. Text callbacks close over a mutable in-memory store; the route updates that store only after a successful atomic write, so the next assembly sees the new text. Alternatives: append rules as a user message (not the requested system-prompt injection), or re-read the file each assembly (unnecessary synchronous I/O).

### GUI

`全局设定` is a global panel: a `main` keyed panel plus a `sidebar.panellist` row with the same id. `项目设定` is a `contextMenus` contribution on the `workspace` target that opens a `shell.overlay` dialog. This follows the host's own Plugins/Automation panels and the workspace menu's existing action contract. No new `settings.section`; the existing automatic-initialization section stays.

### Route

Extend `POST /hiss-plugins/settings` with `read-rules` and `write-rules`. The body limit rises to 4 MiB because a 1 MiB text body can grow under JSON escaping; rule content is limited to 1 MiB. The route's dependencies are injected so the dispatcher stays testable without a host.

## Risks / Trade-offs

- Rules live in the user home, not the repository → document that they do not travel with a project.
- External edits to the store are not watched → restart or save through the GUI.
- Two windows can overwrite each other → last write wins; out of scope.
- A missing `workspaceRegistry` disables project rules while global rules keep working → return a readable refusal and document it.
- Plugin rules are system prompt and native `AGENTS.md` still loads → both apply; rules do not replace the native file.
