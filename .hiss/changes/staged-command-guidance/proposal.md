# Proposal

## Why

`/fix` and `/feat` currently stop after diagnosis or planning and require explicit user confirmation before implementation. That turns every clear, local, reversible change into a multi-turn approval exchange and never asks the agent to compare solutions. Users want these commands to carry work from investigation through implementation in ordered stages, consulting them only when a decision actually needs their input, and want the other model-facing commands to follow the same staged style.

## What Changes

- Make `/fix` an end-to-end staged flow: locate the root cause, explore solutions, choose one (asking only when needed), then implement and verify. Clear Direct/Focused work proceeds in one invocation without a routine confirmation gate; linked Full changes still use OpenSpec as the sole planning-artifact owner and follow its apply boundary.
- Make `/feat` an end-to-end staged flow: understand the request and code, explore designs, choose one (asking only when needed), implement test-first, then verify and report. It follows the same workflow and OpenSpec boundary as `/fix`.
- State the same staged-execution and targeted-question rule in `/review`, `/init`, and `/simplify` while preserving their purpose boundaries: review stays read-only, init changes only AGENTS.md, and simplify preserves behavior and coverage.
- Align the linked workflow prompts for `/fix` and `/feat`, command descriptions and acknowledgments, documentation, and contract tests.
- Leave `/openspec` owned by OpenSpec and leave `/workflow` control and migration safety gates unchanged.

## Capabilities

### New Capabilities

- `staged-command-guidance`: ordered, autonomy-aware instructions for the model-facing slash commands.

### Modified Capabilities

None.

## Impact

- `dsh-hiss-plugins/lib/extend/`: prompt builders for `/fix`, `/feat`, `/review`, `/init`, the `/simplify` skill, and command registration copy.
- `dsh-hiss-plugins/lib/workflow/policy.js`: linked `/fix` and `/feat` prompts.
- `dsh-hiss-plugins/test/extend/` and `dsh-hiss-plugins/test/workflow/policy.test.js`: prompt and registration contracts.
- `dsh-hiss-plugins/README.md` and the change's OpenSpec artifacts.
- No new dependency, command, skill, setting, host service, public export, persisted data change, or archive action.
