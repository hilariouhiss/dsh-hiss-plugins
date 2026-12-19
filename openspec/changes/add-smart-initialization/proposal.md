# Proposal

## Why

Project initialization is currently controlled by two independent opt-in switches. Each missing artifact is either initialized in the background for every new session or never initialized by the plugin. This cannot express the useful middle ground: let the model initialize only the tool a task actually needs, while keeping trivial tasks from paying for an index build or creating OpenSpec files they never use.

## What Changes

- Replace `autoInitOpenspec` and `autoInitCodegraph` with one persisted `initMode` setting: `always`, `smart`, or `off`. **BREAKING** for the local settings document and settings route; these are plugin-owned, internal contracts documented for users.
- Show one accessible three-option setting control on the `dsh-hiss-plugins` page, localized in Chinese and English. Remove the two per-tool switches and their per-tool descriptions.
- Keep `always` behavior the same as both legacy switches enabled: initialize missing CodeGraph and (when the workflow row is active) OpenSpec artifacts in the background, under the existing sandbox, read-only, lock, and lifecycle rules.
- Make `smart` the model-guided mode: no background initialization runs. Mode-aware guidance gives the model standing permission to decide separately for CodeGraph and OpenSpec whether initialization is justified by the task, and to run only the bundled command it chooses inside the session sandbox.
- Make `off` disable both background and model-initiated initialization. Explicit user-requested initialization remains possible.
- Default fresh, missing, corrupt, and invalid settings to `off`. Read legacy settings without rewriting them: both legacy switches on maps to `always`; every other legacy combination maps to `off`. The next save writes only `initMode`.
- Align the CodeGraph, OpenSpec workflow, and initialization guidance so only the active mode grants initialization authority; remove unconditional "initialize missing artifacts" and conflicting "always ask first" instructions.

## Capabilities

### New Capabilities
- `project-initialization`: One persisted three-mode initialization choice, its settings UI, the automatic/manual/model-guided execution rules, and mode-aware model instructions.

### Modified Capabilities

None. The plugin's only existing capability, `plugin-rules`, does not define initialization behavior.

## Impact

- Settings and dispatch: `dsh-hiss-plugins/lib/setup/settings.js`, `actions.js`, `plan.js`, and `setup/index.js`.
- Web settings section and its zh/en dictionaries in `dsh-hiss-plugins/lib/client.js`.
- Model-facing guidance in `dsh-hiss-plugins/lib/codegraph/index.js` and `dsh-hiss-plugins/lib/workflow/policy.js` (plus the workflow skill text owned by that package).
- Tests beside those modules, package/root READMEs, and the package description. No dependency, vendor, CLI, or host API change.
- Smart-mode initialization is performed by the main model through its normal shell tool. There is no extra model call, background job, or dedicated tool; the shell's existing sandbox policy remains authoritative.
