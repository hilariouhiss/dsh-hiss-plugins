# Design

## Context

See `proposal.md` for motivation. Today `lib/setup/settings.js` stores two booleans, `actions.js` validates boolean updates, and `plan.js` maps each boolean to one missing-artifact check. `setup/index.js` listens for `agent/created`, resolves the session sandbox policy, takes a per-project/file lock, and detaches one bundled initialization per missing artifact. `lib/client.js` renders two switches from the same two keys. Model-facing guidance is independent of settings: `lib/codegraph/index.js` tells the model to initialize an unindexed workspace, while the workflow skill and `/openspec` prompt tell it to ask before running `openspec init`. Those texts conflict with any model decision.

Smart decisions happen in the main agent using its existing shell tool. The plugin has no model endpoint of its own, and the DSH host already applies the session sandbox to shell executions. This design therefore changes stored configuration and model instructions rather than adding an executor, an LLM call, or a tool.

## Goals / Non-Goals

**Goals:**

- One setting and one control; deterministic migration and validation.
- Preserve automatic mode's current guarantees, locks, and non-blocking behavior.
- Give smart mode one clear authority to decide and run bundled initializations, with no contradictory workflow instructions.
- Keep off mode free of plugin and model initialization while retaining explicit user control.

**Non-Goals:**

- Guaranteeing that a model makes the best judgment; smart mode is guidance, not deterministic policy.
- Adding an initialization tool, a network service, automatic background jobs in smart mode, or changing either bundled CLI.
- Changing workspace initialization commands, artifact layouts, sandbox enforcement, or OpenSpec workflows themselves.
- Modifying pinned upstream content under `vendor/` or the generated OpenSpec skill corpus.

## Decisions

### 1. Replace the two booleans with a validated tri-state setting

`initMode` is `always`, `smart`, or `off`; the normalized shape is `{ initMode }`. Normalization reads a valid new key first. Without one, only both legacy booleans being exactly `true` maps to `always`; every other legacy value maps to `off`. Missing, corrupt, and unrecognized data is therefore `off`. Reading never writes. `writeSettings` stays atomic and emits only `initMode`, so an old file loses the two legacy keys on its next successful UI/API save. The settings action accepts only `key: "initMode"` with one of the three strings; refusal codes remain `invalid-setting` and `invalid-value`.

A read-time mapping avoids a migration script and startup rewrite. The conservative mixed case cannot preserve partial enabling in a single mode; mapping it to `always` would start an initialization the user had deliberately disabled. The user can choose the new mode after upgrading.

### 2. Render the tri-state choice as one native selector

The two switch rows become one row labelled 初始化 / Initialization with a native `<select>` containing exactly the three choices 总是 / 智能 / 关闭 in Chinese and Always / Smart / Off in English, paired in that order. The heading is the general initialization section; no per-tool titles, boolean toggle, or small explanatory paragraphs remain. The option names carry the meaning. The control has an accessible label, is disabled while its save is pending, and uses the existing save/notice state: success replaces the displayed mode with the normalized response, failure leaves the previous mode selected and shows the error alert. The client key and `data-setting` marker become `initMode`; old dictionaries for the two switches are removed.

A native select matches the existing workspace picker, needs no new component or dependency, and exposes one value rather than two independent controls.

### 3. Keep background initialization exclusively in automatic mode

`planInits` returns planned runs only for `initMode === "always"`: every missing artifact is a candidate, with OpenSpec still gated by the live workflow row. `registerAutoInit` continues to trigger on `agent/created` and executes the existing background runner unchanged: project root detection, bundled commands from `INIT_COMMANDS`, read-only skip, inherited sandbox policy with workspace root, cross-process file lock, recheck after locking, abort on unload, and log-only failures. `smart` and `off` plan nothing, so no listener work starts. Existing artifacts and inactive workflow rows behave as before in automatic mode.

Reusing the runner keeps this change out of the concurrency-sensitive path. Moving initialization into session creation or a blocking hook would regress the guarantee that index builds never stall a session.

### 4. Put mode-aware model guidance in setup and remove competing nudges

The setup module owns the settings state and registers one system-prompt section built by a pure guidance function. Its text depends on the active mode and whether the workflow row is active; it reuses `INIT_COMMANDS` so the exact bundled command is shown only in smart mode. Suggested texts:

- **always:** state that the plugin handles missing artifacts in the background for new sessions and the model must not initiate initialization itself.
- **smart:** state that this setting is the user's standing permission to decide independently for CodeGraph and OpenSpec, without another confirmation. Give the two criteria: CodeGraph only when `.codegraph` is missing and the task needs structural exploration; OpenSpec, only while the workflow row is active, when `openspec` is missing and the task is a Full change or explicitly requests OpenSpec. Direct/Focused tasks skip OpenSpec; trivial tasks can skip both; existing artifacts are skipped. Tell the model to check the artifact, run the bundled command in the project root through its normal shell, respect the sandbox, skip read-only sessions, never install a global CLI, and report failure without retrying the same task unless asked. State that this standing permission overrides generic skill advice to ask first.
- **off:** state that initialization is disabled for plugin and model initiative; initialize only after an explicit user request, and never bypass the sandbox or install a global CLI.

Read the current saved mode whenever prompt assembly runs and whenever a new session is created, so a successful save applies to later turns without restarting the plugin. An already-running background initialization is not retroactively cancelled by changing the mode.

The other model-facing owners only describe their own capabilities:

- `guidanceFor` in `lib/codegraph/index.js` stops suggesting `init -y`; it still describes the bundled tool, the actual namespace, and `projectPath`. Setup's guidance is the only place that grants or denies initialization.
- The `hiss-workflow` skill text and `/openspec` prompt stop saying "always ask before initializing". They defer to the active initialization guidance, and still forbid global CLI installation. In always/off, absent smart authorization naturally preserves asking. In smart, setup already grants permission so no question remains.
- Bundled upstream OpenSpec skills under the generated corpus are not edited. Setup's explicit precedence sentence handles their generic project-check advice.
- Migration commands continue to forbid initializing an additional OpenSpec root; that is a separate scope constraint, not project bootstrap.

Alternatives considered: a new model-callable initialization tool would centralize locking and command selection, but requires new tool registration/host integration and still cannot make a model call it. A separate LLM request would add cost and latency and would not be the acting conversation agent. Prompt guidance uses the agent and shell that already perform the work.

### 5. Explicit user requests remain the fallback in every mode

Off disables plugin and model initiative, not the user's ability to initialize. The commands and skills stay registered. Guidance asks the model to obtain an explicit request in off mode; a direct user request then permits the bundled command. Smart's standing permission already covers the cases in its criteria. Automatic mode does not need model execution because the host schedules it for new sessions; if a read-only or failed automatic run leaves the artifact absent, the model does not work around it.

## Risks / Trade-offs

- **Mixed legacy switches become off.** A user with only one old switch enabled loses automatic initialization until choosing a new mode. This is safer than enabling a tool they had disabled; README and final summary will call out the mapping.
- **Smart mode is probabilistic.** The model may skip a useful initialization or choose it for a marginal task. Clear per-tool criteria and the trivial-task skip limit this; explicit user requests always remain authoritative.
- **Model-run commands do not use the host's background lock.** Smart mode normally has no background runner, but two sessions acting at once can still race. Both check for the artifact first and report nonzero failures without retrying; this rare overlap is accepted rather than introducing a second execution subsystem. Automatic mode's lock is unchanged.
- **Rollback is not symmetric.** An older plugin version sees neither legacy boolean after a new save and treats both as off. Downgrading therefore disables automatic initialization until the user re-enables the old switches; no hidden compatibility mirror keys are written.
- **Generated OpenSpec skill text stays upstream-verbatim.** Setup's guidance must state its precedence explicitly, and tests must cover the combined prompt rather than editing generated content.

## Migration Plan

1. Ship normalization, UI, mode gating, and guidance together; no data migration command or settings-version field is needed.
2. On first read, old both-on files act as `always` and all other old combinations as `off`. The first save through the new page or route persists `{ "initMode": ... }` atomically.
3. Update README to describe the three modes, default, legacy mapping, smart execution boundaries, and rollback behavior.
4. Roll back by reverting the package. Users who had saved the new shape must re-enable the old switches if downgraded.

## Open Questions

None for implementation. The plan uses the safer defaults where the request left details open: direct execution in smart mode, independent per-tool decisions, and off for fresh/corrupt/mixed legacy settings. These choices are visible in the specs and can be changed before implementation starts.
