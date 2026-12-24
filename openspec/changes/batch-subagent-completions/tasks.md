# Tasks

## 1. Ratio setting, storage, and UI

- [x] 1.1 Add failing settings normalization and action tests for `subagentReportRatio`: absent/invalid values resolve to 80, valid integers 1-100 round-trip, invalid writes are refused without changing storage, and existing settings remain compatible; run `node --test test/setup/settings.test.js test/setup/actions.test.js` and confirm the new assertions fail.
- [x] 1.2 Implement ratio normalization, default resolution, validation, and `set` handling in `lib/setup/settings.js` and `lib/setup/actions.js`; rerun the settings and action tests until green.
- [x] 1.3 Add failing client tests for the localized ratio control in the Subagents area: it displays the stored value or default 80, blocks invalid drafts without calling save, and saves a valid changed value with busy/error behavior; run `node --test test/client.test.js` and confirm failures.
- [x] 1.4 Implement the ratio input and localized Chinese/English copy in `lib/client.js` without disturbing profile drafts or the prior collapsible-row behavior; rerun the client tests until green.

## 2. Unified capture, threshold flush, and direct residual reports

- [x] 2.1 Add failing coordinator tests through `applySubagentDefaults` using a fake runtime and live parent: at 80% with five children, four settled outcomes flush together and the fifth reports directly later; below threshold nothing is sent; a single child reports once through the same path; new arrivals join a collecting group; later acts start a new group using its snapshotted ratio.
- [x] 2.2 Implement caller-delivery conversion, per-parent collecting/residual state, integer threshold checks, and single-delivery flush; verify the threshold, residual, joining, new-group, and ratio-snapshot tests pass.
- [x] 2.3 Add failing notice-format tests for start order, completed/aborted/failed statuses, diagnostics, text blocks, structured output, no-closing-text wording, and a rejected activation result alongside a successful sibling; implement the one notice builder and verify all format tests pass.
- [x] 2.4 Add failing lifecycle tests for idle follow-up versus active steer, disposed/replaced parent suppression, direct child messages unmerged, failed starts not buffered, caller-delivery pass-through, unload restoring native startup while pending groups finish once, and existing profile/restriction/retry behavior; implement lifecycle wiring in `lib/subagents/index.js` and verify `node --test test/subagents/index.test.js` passes.

## 3. Documentation and verification

- [x] 3.1 Update `dsh-hiss-plugins/README.md` to document the ratio setting, threshold flush, residual direct reports, unified single/multi rule, and unload/default behavior; verify every statement against the implementation and tests.
- [x] 3.2 Run `npm test` from the repository root and `openspec validate batch-subagent-completions --strict`; confirm all tests and spec validation pass with no warnings from this change.
- [ ] 3.3 In a real DSH session with the updated plugin loaded, run several background Subagents under one parent and confirm one combined notice at the configured share followed by direct notices for leftover children; then confirm a single Subagent reports once.

## Workflow follow-up

- Archive the OpenSpec change after implementation and real-session verification are accepted.
