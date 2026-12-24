# Proposal

## Why

Project initialization was originally controlled by two independent opt-in switches. Each missing artifact was either initialized in the background for every new session or never initialized by the plugin. That could not express the useful middle ground: let the model initialize only the tool a task actually needs, while keeping trivial tasks from paying for an index build or creating OpenSpec files they never use.

## What Changes

- Replace `autoInitOpenspec` and `autoInitCodegraph` with one persisted `initMode` setting: `always`, `smart`, or `off`. **BREAKING** for the local settings document and settings route; these are plugin-owned, internal contracts documented for users.
- Show one accessible three-option initialization control in the `dsh-hiss-work` Settings section, localized in Chinese and English. Remove the two per-tool switches and their per-tool descriptions.
- Keep `always` behavior the same as both legacy switches enabled: initialize missing CodeGraph (`.codegraph`) and OpenSpec (`.hiss`) artifacts in the background using the bundled commands, under the existing sandbox, read-only, lock, and lifecycle rules. The workflow is always on, so no workflow row gates OpenSpec initialization.
- Make `smart` the model-guided mode: no background initialization runs. Mode-aware guidance gives the model standing permission to decide separately for CodeGraph and OpenSpec whether initialization is justified by the task, and to run only the bundled command it chooses inside the session sandbox.
- Make `off` disable both background and model-initiated initialization. Explicit user-requested initialization remains possible.
- Default fresh, missing, corrupt, and invalid settings to `off`. Read legacy settings without rewriting them: both legacy switches on maps to `always`; every other legacy combination maps to `off`. The next save persists the normalized settings document with `initMode` and its other owned settings; the legacy file is never rewritten.
- Align the CodeGraph, OpenSpec workflow, and initialization guidance so only the active mode grants initialization authority; remove unconditional "initialize missing artifacts" and conflicting "always ask first" instructions.

## Capabilities

### New Capabilities
- `project-initialization`: One persisted three-mode initialization choice, its settings UI, the automatic/manual/model-guided execution rules, and mode-aware model instructions.

### Modified Capabilities

None. Settings-page and plugin-feature requirements are owned by the existing `plugin-settings` and `plugin-features` capabilities; this change adds the initialization capability.

## Impact

- Settings and dispatch: `dsh-hiss-work/lib/setup/settings.js`, `actions.js`, `plan.js`, and `setup/index.js`.
- Web settings section and its zh/en dictionaries in `dsh-hiss-work/lib/client.js`.
- Model-facing guidance in `dsh-hiss-work/lib/codegraph/index.js` and `dsh-hiss-work/lib/workflow/policy.js` (plus the workflow skill text owned by that package).
- Tests beside those modules, package/root READMEs, and the package description. No dependency or host API change.
- Smart-mode initialization is performed by the main model through its normal shell tool using the already bundled `hiss-cli` and CodeGraph commands. There is no extra model call, background job, or dedicated tool; the shell's existing sandbox policy remains authoritative.
