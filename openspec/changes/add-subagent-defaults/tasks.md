# Tasks

## 1. Profile storage and route
- [x] 1.1 Replace the single Subagent fields with the validated `subagents` profile list in `lib/setup/settings.js`; update `test/setup/settings.test.js` for normalization, legacy fields, validation, and round-trip writes.
- [x] 1.2 Validate and persist `subagents` in `lib/setup/actions.js`; cover valid lists, clearing, and refusals in `test/setup/actions.test.js` and the HTTP route in `test/setup/index.test.js`.

## 2. Model guidance and runtime application
- [x] 2.1 Add the configured-Subagent catalog section and profile-aware wrapper in `lib/subagents/index.js`; cover prompt prefix, model override capability, explicit non-profile passthrough, duplicate suffix retry, fresh reads, and cleanup in `test/subagents/index.test.js`.
- [x] 2.2 Keep the carrier wiring in `lib/index.js` so installing the bundle supplies the feature without host edits.

## 3. Profile settings UI
- [x] 3.1 Replace the single-default controls with add/remove profile blocks (Name, Model, Description, Prompt), validation, saved/failed notices, and localized dictionaries in `lib/client.js`.
- [x] 3.2 Read the advertised model catalog through `remote.models` and cover rendering, add/edit/remove/save, validation, failures, and Chinese labels in `test/client.test.js`.
- [x] 3.3 Add localized built-in templates for code review, exploration, debugging, testing, and documentation with a one-click add action that skips existing names; cover template validity, localization, and non-duplicating insertion in `test/client.test.js`.
- [x] 3.4 Add per-profile tool availability (`all`, `read-only`, `read-only-web`, `read-write`, `read-write-web`) to settings validation, the profile editor, and the common templates; cover presets in `test/setup` and `test/client.test.js`.
- [x] 3.5 Enforce tool availability before the child's first model step with scoped tool restrictions and a root guard; cover preset classification, child-id tracking, masks, guard denials, and disposal in `test/subagents/index.test.js`.

## 4. Metadata and verification
- [x] 4.1 Update package metadata, locale display text, README, and manifest tests; consolidate the recent feature set into one minor bump to 5.3.0.
- [x] 4.2 Run package tests, repository tests, upstream check, OpenSpec strict validation, smoke boot, and repack/install the updated package into the web profile.
