# Proposal

## Why

Today the built-in `/fix`, `/feat`, `/review`, `/init`, and `/simplify` procedures are reachable only when the user types the matching slash command. A natural-language request such as "fix the checkout failure" or "review this diff" can be handled ad hoc without selecting the existing workflow. DSH already gives the model a catalog of model-invocable skills and tells it to load skills whose descriptions match the task, so the plugin should expose its workflows there and explicitly route clear intent to them.

## What Changes

- Expose the `/fix`, `/feat`, `/review`, and `/init` workflow procedures as the model-invocable runtime skills `hiss-fix`, `hiss-feat`, `hiss-review`, and `hiss-init` alongside their existing host commands, and make the existing `simplify` skill model-invocable as well as user-invocable. The `hiss-` names avoid shadowing common user-level skill names. Skill descriptions state the natural-language intents they serve.
- Add an always-on intent-routing rule to the unified workflow policy: a clear natural-language match loads the matching model-invocable workflow skill with the `skill` tool and follows it directly without asking the user to type a command. Explicit commands and instructions keep priority, and ordinary questions or unrelated requests trigger no workflow.
- Reuse the staged procedures and safeguards from the command prompts so automatic selection keeps the same stages, evidence rules, read-only/AGENTS-only/behavior-preserving boundaries, and complexity triage. `/fix` and `/feat` still let OpenSpec own Full-change artifacts and its planning/apply boundary; workflow-off behavior uses the standalone procedures.
- Keep host commands, `/openspec`, the existing OpenSpec/ponytail skills, and workflow-link behavior intact. Deterministic `/workflow` controls and migration and the `/ponytail` level switch remain explicit.
- Update extend registration, prompt contract tests, routing policy tests, and package documentation.

## Capabilities

### New Capabilities

- `intent-workflow-routing`: automatic selection of built-in workflows from natural-language intent through model-invocable skills, with explicit commands and non-matching behavior preserved.

### Modified Capabilities

None.

## Impact

- `dsh-hiss-plugins/lib/extend/`: prompt modules for fix, feature, review, and init; simplify skill metadata/content; runtime skill registration and optional skills injection.
- `dsh-hiss-plugins/lib/workflow/policy.js`: always-on routing policy text.
- `dsh-hiss-plugins/test/extend/` and `dsh-hiss-plugins/test/workflow/policy.test.js`: prompt, registration, invocation, and policy contracts.
- `dsh-hiss-plugins/README.md` and the change's OpenSpec artifacts.
- No new command, dependency, configuration value, host interception hook, vendor edit, or persisted data change.
