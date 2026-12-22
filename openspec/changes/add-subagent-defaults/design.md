# Design

## Profile storage
`hiss-plugins.json` gains `subagents`, an array of `{ name, model, description, prompt }`. `model` is either `null` (no override, use native defaults) or `{ provider, model }`. Normalization trims names, prompts, and model ids; collapses description whitespace to one line; drops invalid or duplicate entries when reading untrusted files. The `/hiss-plugins/settings` set action validates the full list and rejects invalid names, duplicates, missing descriptions, non-string prompts, or malformed models. Legacy `subagentName`/`subagentPrompt` are ignored.

## Model guidance
`lib/subagents/index.js` registers the `hiss-subagents:catalog` system-prompt section (order 9, literal text) that lists `- \`name\`: description` for each profile and tells the model to pass the exact name as the native `subagent` tool's `name`. It never includes prompt or model fields. The section reads the current settings at each assembly so saves apply to later steps.

## Runtime application
The carrier row waits for the optional `subagents` service and replaces its live `startActivation` method. When a request's `name` matches a configured profile, the wrapper:
- prepends a non-empty profile prompt as a text block without mutating the caller's array;
- replaces `agentOptions` with the profile route, clearing `reasoningEffort`, when the profile has a model and the provider supports `agentOptions`; and
- retries duplicate sibling-name rejections with `-2`, `-3`, … within 32 characters for cataloged children.

Requests with no matching profile pass through unchanged. Unloading restores the previous own property or prototype method. The catalog section and wrapper are independent effects.

## Settings page
The Settings section lists editable profile blocks with Name, Model, Description, and Prompt controls, plus Add and Remove actions and one Save button. Model choices come from `ctx.remote.models.catalog()` plus any saved unavailable route. Client-side validation mirrors the Host rules before posting the whole list through the existing settings route.

## Built-in templates
Five templates follow common subagent guidance: short distinct single-line descriptions as routing signals, detailed task-specific prompt checklists and output contracts kept out of the parent context, and separate read-only review/exploration instructions versus implementation roles. Templates default to no model override, carry Chinese and English descriptions/prompts selected from the active client locale, and are inserted as drafts only; existing profile names are skipped and Save remains explicit.

## Tool availability
Profiles gain `tools`: `all` (default, unrestricted), `read-only`, `read-only-web`, `read-write`, or `read-write-web`. Restricted presets classify known tools into read (file/search/read-only analysis), write (file edits/present/worktree/goals), exec (shell/terminal/jobs/desktop/plugin management/schedules), web (`web_search`/`web_fetch`), and other (delegation/MCP/unknown). For an in-process continuable child with a restricted profile, the wrapper reserves its `childId` before calling the native service, tracks it, and on `agent/created` applies `agent.ctx.tools.restrict({ deny })` with all disallowed known and currently visible tool names. A root tool guard denies disallowed calls for tracked restricted agents, including later/dynamic tools and explicit overrides. Masks and guard entries are disposed on agent disposal and plugin unload; non-local/out-of-process providers own their tool permissions.
