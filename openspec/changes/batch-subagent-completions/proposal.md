# Proposal

## Why

DSH delivers one completion notice as soon as each Subagent settles. When several run concurrently, every notice wakes the parent separately, so the user receives fragmented reports; waiting for every child delays useful results from most of the group. The plugin should report a configured share together and let the remainder report directly, using one rule for groups of any size.

## What Changes

- Add an integer percentage setting `subagentReportRatio` (1-100, default 80) to plugin settings and the Subagents area of the settings page. Missing or invalid stored values fall back to 80; route writes accept only integers in range.
- For each direct parent with the carrier row active, intercept parent-delivered Subagent activations into a collecting group. Flush the completed, unreported children as one combined notice as soon as `settled * 100 >= ratio * total`.
- Treat the still-running children left after a flush as direct reporters: each sends its own notice when it settles. Children started after a flush form a new collecting group with the ratio current at its start.
- Use one threshold rule and one notice builder for any child count. A single child (1/1) reaches every valid ratio and reports once through the same path; no single-versus-multiple branch exists.
- Keep every child's name, stop status, diagnostic, closing text, structured result, and rejection detail in start order. Preserve immediate start results, profiles, restrictions, duplicate-name retry, live-parent-only delivery, and existing caller-delivered pass-through.
- Restore native startup for new activations on unload while already intercepted groups still finish their reporting rule.
- Update tests and documentation; add no new tool, dependency, or host-package change.

## Capabilities

### New Capabilities
- `subagent-result-batching`: Configured share-based combined completion reporting with direct reporting for the remaining children.

### Modified Capabilities
None.

## Impact
- `dsh-hiss-plugins/lib/setup/settings.js`, `lib/setup/actions.js`: ratio normalization, validation, and persistence.
- `dsh-hiss-plugins/lib/subagents/index.js`: per-parent threshold coordinator, combined notice builder, tail reporting, lifecycle.
- `dsh-hiss-plugins/lib/client.js`: localized ratio control in the Subagents settings area.
- Matching settings, action, client, and subagent tests plus `dsh-hiss-plugins/README.md`.
