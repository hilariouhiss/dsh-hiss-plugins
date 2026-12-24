# Tasks

## 1. Host workspace list

- [x] 1.1 Add failing tests: `workspaceList` projection in `test/setup/rules.test.js` and a `list-workspaces` route case in `test/setup/index.test.js`; run `node --test-isolation=none --test test/setup/rules.test.js test/setup/index.test.js` and confirm the new cases fail for the missing feature.
- [x] 1.2 Implement `workspaceList` in `lib/setup/rules.js` and the `list-workspaces` branch in `lib/setup/index.js`; rerun the two host test files and confirm all pass.

## 2. Browser half

- [x] 2.1 Rewrite `test/client.test.js` expectations for the merged settings page (switches, global editor, project editor, workspace picker), the removed `main`/`sidebar.panellist`/`contextMenu.icon`/project-overlay registrations, the `mcp.dialog`-only overlay set and the new `list-workspaces` request; run `node --test-isolation=none --test test/client.test.js` and confirm the new/updated cases fail.
- [x] 2.2 Implement the merged `HissSettingsPage`, workspace picker and inject face in `lib/client.js`; remove the old GUI registrations, stores, styles and helpers; rerun `node --test-isolation=none --test test/client.test.js` until green.
- [x] 2.3 Restyle the page to the host Settings presentation (18px title, 13px group heads, native cards/rows/dividers, 36x20 switch, native field/select/textarea/save styles) and pin the switch semantics plus heading hierarchy in `test/client.test.js`.

## 3. Locale, docs and version

- [x] 3.1 Update the inline zh/en dictionaries, `locale/zh.json`, `locale/en.json` and `meta.description`; run the dictionary-sync test.
- [x] 3.2 Update `dsh-hiss-plugins/README.md`, root `README.md`, `AGENTS.md`, and set `package.json` version to 4.2.0 with the new description.

## 4. Verification

- [x] 4.1 Run `cd dsh-hiss-plugins && node --test-isolation=none --test` and `openspec validate --all`; confirm all pass.
- [x] 4.2 Review the final diff for stale references to the removed entry points and report what changed; note that a real GUI/restart smoke remains manual.
