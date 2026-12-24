# Design

## Context

The carrier row already owns the same-origin `POST /hiss-plugins/settings` route and the browser half's `settings.section` page (which the host renders in Settings and on the plugin's row page in the Plugins page). The rules store, prompt sections and `read-rules` / `write-rules` actions stay unchanged; only the GUI entry points move.

## Goals / Non-Goals

**Goals:**

- Put the global and project rule editors on the plugin's existing settings page and remove the sidebar/workspace-menu entry points.
- Keep project rules editable without a current-session/workspace context by listing registered workspaces on the host and selecting one in the page.
- Keep the change inside `lib/client.js`, `lib/setup/rules.js`, `lib/setup/index.js`, locale files, tests and docs.

**Non-Goals:**

- No rule store, matching, prompt-injection, limits or persistence-format change.
- No current-session workspace auto-selection, session picker or per-session rules.
- No new bundle row, plugin tab, settings section, dependency, export or peer declaration.

## Decisions

### One settings page

Extend the existing `settings.section` entry with three blocks: automatic initialization, global rules, project rules. The host already renders that entry both in Settings and on the plugin's row page, so no second registration is needed. Alternatives: a new setting section (splits the plugin's configuration across two pages) or the Plugins management tab (that tab is for row switches, not settings).

### Workspace list through the plugin route

Add `{ "action": "list-workspaces" }` to the existing route. The host projects `workspaceRegistry.list()` into `{ id, title, path }[]`; a profile without the registry (or without `list`) answers an empty list so the page still loads. This keeps the browser half dependency-free instead of requiring the client `workspaces` service and its subscription lifecycle. Alternatives: inject `workspaces` (optional-service complexity and a new graph dependency), or fold the list into `read-rules` (mixes two response shapes).

### Workspace picker

The settings page selects the first registered workspace by default; the user can pick another. Project reads and writes carry that workspace id, so the host still resolves the canonical path through the registry and the client never supplies an arbitrary path. A page with no workspaces shows an empty-state line and no project editor. Alternatives: a free-text path (needs canonicalization/validation and is easier to get wrong) or a current-workspace-only editor (the settings page has no such context).

### Removals

Delete the `main` panel, `sidebar.panellist` row, `contextMenu.icon` registration, `contextMenus` contribution, project `shell.overlay`, and their stores/styles. The `/mcp` dialog, chat-node projection and `commandUi` decoration remain. Removing the optional `contextMenus` injection is intentional: the only contributor is gone.

### State and errors

The page loads settings, global rules and workspaces in parallel; a failure shows the page error. The project rule loads separately after a workspace is selected, so its failure keeps the global editor usable. Each editor keeps its own busy/notice state; switching workspaces discards an unsaved project draft (documented limit).

### Test harness constraint

`test/client.test.js` renders components with a single positional hook cursor and calls function components during flattening with no active render pass. The page therefore stays one component with top-level hooks; no new stateful child components.

### Native presentation

The page follows the host Settings section rhythm instead of bespoke cards: an 18px page title, 13px group heads, a `0 16px` settings card per group, 16px rows separated by 0.5px dividers, the host's 36x20 switch, 13px field labels with 12px hints, layer-3 input fills, and the filled save from the plugin settings form. The browser half only receives React, so these are token-backed inline styles rather than imports from the host UI packages.

## Risks / Trade-offs

- The settings page grows taller; the host panel scrolls, but the real layout needs a manual GUI check.
- The default workspace is the first registered one, not the session's workspace.
- A mixed old/new deployment fails the `list-workspaces` request; restart with both halves.
- Removing the sidebar entry changes existing muscle memory; the user asked for the move.
- Existing rules are untouched; workspaces deleted from the registry remain in the store but are not editable until re-registered.
