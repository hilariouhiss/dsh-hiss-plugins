# Proposal

## Why

The unified workflow already chooses OpenSpec for Full changes and keeps lighter paths conversational, but it does not tell the model when CodeGraph should supply code context or how Ponytail relates to workflow triage. With both features enabled, separate prompts can read as parallel or competing instructions.

## What Changes

- Make CodeGraph an optional investigation aid inside the unified workflow: use an available, usable index where graph lookup helps with code discovery or impact, fall back to normal inspection, and reuse findings when a task escalates.
- Treat active Ponytail guidance as the minimal-change method across Direct, Focused, and Full change work, while keeping the workflow's own smallest-sufficient-change rule as fallback and preserving OpenSpec ownership, confirmation gates, and required checks.
- Update the workflow's always-on and detailed skill instructions, their contract tests, and the workflow documentation.
- Keep the feature rows, switches, commands, persisted levels, and carrier-owned CodeGraph initialization unchanged. Add no dependency, new command, setting, or migration.

## Capabilities

### New Capabilities

- `workflow-methods`: Conditional use of CodeGraph investigation and Ponytail minimal-change guidance inside the unified workflow, with ownership and feature controls kept separate.

### Modified Capabilities

None.

## Impact

- `dsh-hiss-plugins/lib/workflow/policy.js` and `dsh-hiss-plugins/test/workflow/` prompt contracts.
- Both READMEs and `AGENTS.md`.
- No runtime coupling, manifest, command, setting, dependency, vendor, or persisted-data change.
