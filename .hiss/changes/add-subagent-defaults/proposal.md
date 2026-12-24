# Proposal

## Why
Installing the plugin should be enough to configure specialist Subagents for different purposes. A single default triple cannot express several roles with their own model, name, model-facing description, and prompt, and editing installed host packages does not survive reinstall or upgrade.

## What Changes
- Replace the single Subagent defaults with an add/remove list of configured profiles. Each profile holds a unique name, an optional model override, a one-sentence description for the model, and a prompt.
- Persist the list as `subagents` in `~/.dsh/hiss-plugins.json`; validate names, uniqueness, descriptions, tools, and model routes. Legacy single-Subagent `subagentName`/`subagentPrompt` fields are ignored rather than failing the document.
- Advertise configured profile names and descriptions to the model through a system-prompt section. The model selects a profile with the native `subagent` tool's `name` argument.
- Wrap the live `ctx.subagents.startActivation` service to apply the selected profile's prompt prefix, model override (when the backend supports `agentOptions`), and duplicate-name suffix retry; restore the original method on unload.
- Show the profile editor in the plugin's Settings page with localized labels, catalog-backed model pickers, inline validation, and saved/failed notices. Model overrides are stored per profile in the plugin document; the Host default model setting remains untouched.
- Ship five commonly useful, non-overlapping profile templates in Chinese and English (`code-reviewer`, `explorer`, `debugger`, `test-engineer`, `doc-writer`) with a one-click add action that skips names already present and never overwrites drafts.
- Add per-profile tool availability with quick presets (read-only, read-only + web, read-write, read-write + web, all), enforced for in-process children before their first model step by scoped tool restrictions plus a runtime guard. Templates default review/exploration to read-only and debugging/testing/docs to read-write.

## Capabilities
### New Capabilities
- `subagent-defaults`: Plugin-owned specialist Subagent profiles (name, model, description, prompt), their settings UI, storage, model guidance, and runtime application.

### Modified Capabilities
None.

## Impact
- `dsh-hiss-plugins/lib/setup/settings.js`, `lib/setup/actions.js`, `lib/subagents/index.js`, `lib/index.js`, `lib/client.js`.
- Plugin settings, runtime wrapper, client and manifest tests; README, package metadata and localization; consolidated minor version 5.3.0.
- No new dependency, host package edit, or public tool contract change. The native `subagent` tool and system prompt are reused.
