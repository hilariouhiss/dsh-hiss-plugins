# Design

## Context

See `proposal.md` for motivation. `lib/setup/settings.js` stores the bundle settings, including `initMode` alongside the configured specialist Subagents, combined-report ratio, and add-on switches. `actions.js` validates settings route updates, `plan.js` maps `initMode` to missing-artifact checks using the bundled `hiss-cli` and CodeGraph commands, and `setup/index.js` listens for `agent/created`, resolves the session sandbox policy, takes a per-project lock, and detaches one bundled initialization per missing artifact. `lib/client.js` renders one native initialization select in the `dsh-hiss-work` Settings section. Model-facing guidance lives in `lib/setup/plan.js`: `lib/codegraph/index.js` only describes the bundled CodeGraph tool, and `lib/workflow/policy.js` with the workflow skill text defers initialization permission to the active setup guidance. The workflow is always on, so no workflow-row flag gates OpenSpec initialization.

Smart decisions happen in the main agent using its existing shell tool. The plugin has no model endpoint of its own, and the DSH host already applies the session sandbox to shell executions. This design therefore changes stored configuration and model instructions rather than adding an executor, an LLM call, or a tool.

## Goals / Non-Goals

**Goals:**

- One initialization setting and one control; deterministic migration and validation while preserving the document's other owned settings.
- Preserve automatic mode's guarantees: bundled commands, project-root selection, locks, and non-blocking behavior.
- Give smart mode one clear authority to decide and run bundled initializations, with no contradictory workflow instructions.
- Keep off mode free of plugin and model initiative while retaining explicit user control.

**Non-Goals:**

- Guaranteeing that a model makes the best judgment; smart mode is guidance, not deterministic policy.
- Adding an initialization tool, a network service, automatic background jobs in smart mode, or changing either bundled CLI.
- Changing workspace initialization commands, artifact layouts, sandbox enforcement, or OpenSpec workflows themselves.
- Modifying upstream baselines under `upstream/` or the bundled OpenSpec skill files under `lib/skills/`.

## Decisions

### 1. Replace the two initialization booleans with a validated tri-state setting

`initMode` is `always`, `smart`, or `off` within the normalized settings document. Normalization reads a valid new key first. Without one, only both legacy booleans being exactly `true` maps to `always`; every other legacy value maps to `off`. Missing, corrupt, and unrecognized data is therefore `off`. Reading never writes. `writeSettings` stays atomic and persists the normalized settings document with `initMode` and its other owned settings, so an old file loses the two legacy keys on its next successful UI or API save while the legacy file stays untouched. In the settings action, `key: "initMode"` accepts only one of the three strings; refusal codes remain `invalid-setting` and `invalid-value`, and other settings keys are owned by their own requirements.

A read-time mapping avoids a migration script and startup rewrite. The conservative mixed case cannot preserve partial enabling in a single mode; mapping it to `always` would start an initialization the user had deliberately disabled. The user can choose the new mode after upgrading.

### 2. Render the tri-state choice as one native selector

The two initialization switch rows become one row labelled 初始化 / Initialization with a native `<select>` containing exactly the three choices 总是 / 智能 / 关闭 in Chinese and Always / Smart / Off in English, paired in that order. The heading is the general initialization section; no per-tool titles, boolean toggles, or small explanatory paragraphs remain. The option names carry the meaning. The control has an accessible label, is disabled while its save is pending, and uses the existing save/notice state: success replaces the displayed mode with the normalized response, failure leaves the previous mode selected and shows the error alert. The client key and `data-setting` marker are `initMode`; old dictionaries for the two switches are removed. Other settings groups on the `dsh-hiss-work` page are unaffected.

A native select matches the existing workspace picker, needs no new component or dependency, and exposes one value rather than two independent controls.

### 3. Keep background initialization exclusively in automatic mode

`planInits` returns planned runs only for `initMode === "always"`: every missing artifact is a candidate, with `.hiss` mapped to the bundled `hiss-cli init` command and `.codegraph` to the bundled CodeGraph `init -y` command. The workflow is always on, so there is no workflow-row flag to consult. The project root is the nearest ancestor containing `.git` (a file in a worktree) or the session directory itself. `registerAutoInit` continues to trigger on `agent/created` and executes the background runner unchanged: read-only skip, inherited sandbox policy with `workspaceRoot` set to the project root, cross-process file lock under `~/.dsh/hiss-work-init/`, recheck after locking, one run per project per process, abort on unload, and log-only failures. `smart` and `off` plan nothing, so no background work starts. Existing artifacts and read-only sessions behave as before in automatic mode.

Reusing the runner keeps this change out of the concurrency-sensitive path. Moving initialization into session creation or a blocking hook would regress the guarantee that index builds never stall a session.

### 4. Put mode-aware model guidance in setup and remove competing nudges

The setup module owns the settings state and registers one system-prompt section (`hiss-work:init-guidance`, order 8) built from the pure `initGuidance` function. Its text depends on the active saved mode; smart mode reuses `INIT_COMMANDS` so the exact bundled commands are shown only there. Guidance reads the current saved mode on each prompt assembly, so a successful save applies to later turns without restarting the plugin.

- **always:** state that the plugin handles missing CodeGraph and OpenSpec artifacts in the background for new sessions and the model must not initiate initialization itself; if an artifact is missing, continue without it and never install or upgrade a global CLI or bypass the sandbox.
- **smart:** state that this setting is the user's standing permission to decide independently for CodeGraph and OpenSpec, without another confirmation. CodeGraph may initialize only when `.codegraph` is missing and the task needs structural exploration; OpenSpec may initialize only when `.hiss/` is missing and the task is a Full change or explicitly requests OpenSpec, while Direct and Focused tasks that do not explicitly request OpenSpec must not initialize it. Small, local, or trivial tasks that need neither exploration nor a Full change skip both. Tell the model to check for the artifact first, run the bundled command in the project root through its normal shell tool, respect the sandbox, skip read-only sessions, never install or upgrade a global CLI or download another runtime, and report failure without retrying the same task unless asked. State that this standing permission overrides generic skill advice to ask first.
- **off:** state that initialization is disabled for plugin and model initiative; run an initialization only after an explicit user request using the bundled command, respect the session sandbox, and never install or upgrade a global CLI or bypass the sandbox.

The other model-facing owners only describe their own capabilities:

- `guidanceFor` in `lib/codegraph/index.js` stops suggesting `init -y`; it still describes the bundled tool, the actual namespace, and `projectPath`. Setup's guidance is the only place that grants or denies initialization.
- The `hiss-workflow` skill text and `/hiss` prompt stop saying "always ask before initializing". They defer to the active initialization guidance, and still forbid global CLI installation. In always/off, absent smart authorization naturally preserves asking. In smart, setup already grants permission so no question remains.
- The bundled OpenSpec skill corpus is not edited by this change. Setup's explicit precedence sentence handles their generic project-check advice.
- Migration commands continue to forbid initializing an additional `.hiss` root; that is a separate scope constraint, not project bootstrap.

Alternatives considered: a new model-callable initialization tool would centralize locking and command selection, but requires new tool registration/host integration and still cannot make a model call it. A separate LLM request would add cost and latency and would not be the acting conversation agent. Prompt guidance uses the agent and shell that already perform the work.

### 5. Explicit user requests remain the fallback in every mode

Off disables plugin and model initiative, not the user's ability to initialize. The commands and skills stay registered. Guidance asks the model to obtain an explicit request in off mode; a direct user request then permits the bundled command. Smart's standing permission already covers the cases in its criteria. Automatic mode does not need model execution because the host schedules it for new sessions; if a read-only or failed automatic run leaves the artifact absent, the model does not work around it.

## Risks / Trade-offs

- **Mixed legacy switches become off.** A user with only one old switch enabled loses automatic initialization until choosing a new mode. This is safer than enabling a tool they had disabled; README and final summary call out the mapping.
- **Smart mode is probabilistic.** The model may skip a useful initialization or choose it for a marginal task. Clear per-tool criteria and the trivial-task skip limit this; explicit user requests always remain authoritative.
- **Model-run commands do not use the host's background lock.** Smart mode normally has no background runner, but two sessions acting at once can still race. Both check for the artifact first and report nonzero failures without retrying; this rare overlap is accepted rather than introducing a second execution subsystem. Automatic mode's lock is unchanged.
- **Rollback is not symmetric.** An older plugin version sees neither legacy boolean after a new save and treats both as off. Downgrading therefore disables automatic initialization until the user re-enables the old switches; no hidden compatibility mirror keys are written.
- **Existing OpenSpec skill text is not rewritten by this change.** Setup's guidance states its precedence explicitly, and tests cover the combined prompt rather than editing that skill text.

## Migration Plan

1. Ship normalization, UI, mode gating, and guidance together; no data migration command or settings-version field is needed.
2. On first read, old both-on files act as `always` and all other old combinations as `off`. The first save through the new page or route persists the normalized settings document atomically to `~/.dsh/hiss-work.json`, including `initMode` and the other owned settings, without modifying the legacy file.
3. Update README to describe the three modes, default, legacy mapping, smart execution boundaries, and rollback behavior.
4. Roll back by reverting the package. Users who had saved the new shape must re-enable the old switches if downgraded.

## Open Questions

None for implementation. The plan uses the safer defaults where the request left details open: direct execution in smart mode, independent per-tool decisions, and off for fresh/corrupt/mixed legacy settings. These choices are visible in the specs and can be changed before implementation starts.
