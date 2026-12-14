# Tasks

## 1. Store and prompt text

- [x] 1.1 Add `lib/setup/rules.js` for the JSON store, normalization, atomic write, project path matching and prompt text; verify with `node --test test/setup/rules.test.js`.
- [x] 1.2 Add the global/project prompt-section registration in `lib/setup/index.js`; verify section names, order and literal text in `test/setup/index.test.js`.

## 2. Host route

- [x] 2.1 Add `read-rules` / `write-rules` actions and the 4 MiB body limit; verify global and project round-trips, missing workspace and oversized content in the setup tests.

## 3. Browser GUI

- [x] 3.1 Add the `全局设定` main panel and sidebar row; verify registration, label and save flow in `test/client.test.js`.
- [x] 3.2 Add the `项目设定` workspace-menu action and overlay dialog; verify menu target/order, dialog load and save in `test/client.test.js`.
- [x] 3.3 Add both locale dictionaries and inline client copies; verify the dictionary-sync test.

## 4. Documentation and verification

- [x] 4.1 Document the store, prompt injection and both GUI entries in the READMEs and AGENTS.md.
- [x] 4.2 Run the package test suite and the repository test command; verify all tests pass.