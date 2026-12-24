# Design

## Context

See `proposal.md` and `specs/subagent-result-batching/spec.md`. DSH's native `subagent` tool calls `ctx.subagents.startActivation` with `delivery: 'parent'` and immediately returns the started name. The runtime normally emits one completion notice per child. The activation receipt exposes `result`, settled after teardown, and accepts `delivery: 'caller'` to suppress runtime parent notices. The plugin already wraps this live method for profiles and restores it on unload. Settings are normalized in `lib/setup/settings.js`, dispatched by `lib/setup/actions.js`, and edited through the prebuilt `lib/client.js` settings page.

## Goals / Non-Goals

**Goals:**

- Apply one threshold and notice format to every child count, including one child, with no single/multiple branch.
- Flush most results early at the configured share and let residual children report directly as they settle.
- Keep ratio configuration local, validated, backward compatible with existing documents, and immediately usable for new groups.

**Non-Goals:**

- No new model-facing tool, dependency, host package edit, per-project override, or persisted batch state.
- No timeout, new cancellation control, ordering guarantee for direct messages, or change to caller-delivered requests.
- No retroactive recomputation of an already collecting group when the setting changes.

## Decisions

### Percentage setting with optional storage and runtime default

`subagentReportRatio` is an integer 1-100 stored beside `initMode` and `subagents` in the plugin document. `normalizeSettings` preserves it only when already valid and omits it otherwise; `reportRatioOf(settings)` resolves the absent value to 80. This keeps older documents and their existing normalized shape valid while giving new writes and the UI one effective value. The settings route validates and saves it as its own key; it does not couple ratio writes to the Subagents Save button. The settings page shows a number input in the Subagents card, keeps a local draft, validates on blur or Enter, saves valid changed values, and reports localized invalid/save failures without discarding profile drafts.

### Per-parent collecting group with threshold formula

The live `startActivation` wrapper converts a parent-delivered request to caller delivery through an optional delivery override in `startWithDefaults`, keeping the original request's cataloged status and all profile/retry behavior. After a successful start it registers one entry (`name`, result promise, running/settled state) in the direct parent's collecting group. A group created at start snapshots the ratio current at that moment. Entries are held in start order. On every settlement, with `K` settled unreported entries and `N` started entries, the coordinator compares `K * 100 >= ratio * N` using integers.

On reaching the threshold, the coordinator removes the group as a collecting target, delivers the `K` outcomes together, and marks its `N - K` running entries as direct reporters. Each direct reporter owns its single-entry notice when it settles. Because the group is no longer the collecting target, a later start creates a fresh group that snapshots the current ratio. For one child `1 * 100 >= ratio * 1` is always true for 1-100, so the same branch reports it once. If all remaining children settle before the threshold, then `K = N` always satisfies the formula, so no pending group can strand.

### One notice builder for one or many entries

A single formatter accepts an ordered entry list and builds one `UserMessage` through `createUserMessage` with a plugin-owned notice source and combined summary. Sections in start order contain the runtime child name, mapped stop status, diagnostic, non-empty final text blocks (or an explicit no-closing-text line), structured result JSON when present, or the rejection message when `result` rejected. Direct reports call the same formatter with a one-entry list. Delivery uses the exact captured parent: check the live agents registry by identity, then call `followup` while idle or `steer` while active, catching and logging delivery errors like the native runtime.

### Lifecycle and pass-through

Groups are keyed by exact parent object and drop when the parent disposal event fires; delivery rechecks live identity, so a disposed or replaced parent receives nothing. Activations already intercepted remain owned by their result handlers after the wrapper unloads: they still flush at their snapshotted ratio or report directly if already marked residual. Unload restores the original method so new starts use native parent notices again. Caller-delivered requests are not converted or tracked. Failed start requests throw before creating an entry. Direct child messages use another path and are untouched.

## Risks / Trade-offs

- A slow child can prevent the share from being reached until it settles -> expected trade-off; existing interruption still settles children so the group drains.
- Residual direct notices can interleave with a newer collecting group -> each notice is independent and start order is preserved within each notice.
- Blur-triggered ratio saves could double-submit -> guard with a busy flag and skip unchanged values; failed writes keep the draft for correction.
- Custom notice wording differs from native per-child notices -> preserve statuses, diagnostics, closing text, structured output, and rejection detail with dedicated tests.
- An explicit child message may duplicate content later found in the completion notice -> direct messages intentionally remain independent.

## Migration Plan

No data migration. Existing documents without the ratio use 80%. Disabling/reloading the carrier row restores native startup for new delegations while intercepted groups finish once.
