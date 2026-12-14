# Proposal

## Why

The plugin's global and project rule editors live in two unrelated surfaces (the left sidebar and the workspace context menu) while the plugin already owns a page in Settings. Users who configure the plugin in Settings must hunt elsewhere for its rules, and the sidebar/menu entries add UI surface the user asked to consolidate.

## What Changes

- **BREAKING**: remove the left-sidebar `全局设定` panel and the workspace-menu `项目设定` action and overlay.
- Extend the existing `dsh-hiss-plugins` settings page with one global-rules editor and one project-rules editor.
- Add a workspace picker to the project editor: the page lists registered workspaces and reads/writes the selected workspace's rule.
- Add a `list-workspaces` action to the existing same-origin `POST /hiss-plugins/settings` route, returning `{ id, title, path }` per registered workspace.
- Update the zh/en dictionaries, both READMEs, AGENTS.md and the package version.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plugin-rules`: the two GUI entry-point requirements change from the sidebar and workspace menu to the plugin settings page; rule storage, prompt injection, save/reload and unknown-workspace behavior stay the same.

## Impact

- `lib/client.js`, `lib/setup/rules.js`, `lib/setup/index.js`, `locale/*.json`, their tests, docs and `package.json`.
- No new dependency, export, bundle row, peer declaration or persisted-data format.
- Existing rules in `~/.dsh/hiss-rules.json` stay valid; only the entry points move.
