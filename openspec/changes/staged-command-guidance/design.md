# Design

## Context

The extend row owns pure, string-building prompt modules for `/fix`, `/feat`, `/review`, and `/init`, plus the user-invocable `/simplify` skill. When the workflow row is active, `/fix` and `/feat` replace their standalone prompts with the linked prompt in `lib/workflow/policy.js`, which adds complexity triage and bundled OpenSpec guidance. Today `/fix` and `/feat` hard-stop before editing in both paths. `/review`, `/init`, and `/simplify` already act on their own scopes but do not share one explicit staged-execution rule.

Bundled OpenSpec skills keep their upstream planning boundary: a proposal workflow stops after planning artifacts and waits for a new request before apply. The bundle must not edit `vendor/` or generated OpenSpec skill snapshots.

## Goals / Non-Goals

**Goals:**

- Make `/fix` and `/feat` complete clear Direct/Focused work in ordered stages without a routine approval gate.
- Make solution exploration and the evidence-based, ask-only-when-needed choice explicit.
- Give `/review`, `/init`, and `/simplify` the same staged-execution framing without changing their purpose.
- Keep linked and standalone behavior coherent and make command copy and tests match.

**Non-Goals:**

- No new command, skill, setting, dependency, host service, public export, or prompt-rendering engine.
- No change to `/review` being read-only, `/init` writing only `AGENTS.md`, or `/simplify` preserving behavior, contracts, and coverage.
- No change to `/openspec`, deterministic `/workflow` controls, or the preview/apply safety boundary of `/workflow migrate`.
- No vendor or generated OpenSpec skill edits and no second planning format.

## Decisions

### Edit the existing prompt builders instead of adding a shared stage framework

Each command has a different purpose and evidence standard, so one generic stage renderer would hide more than it reuses. Keep the five prompts in their current pure modules and state the short staged-execution and ask-only-when-needed rule in each. Contract tests enforce the shared behavior across all five. `policy.js` keeps its own linked prompt because it also carries triage, OpenSpec ownership, and the bundled CLI.

### Remove the routine gate from `/fix` and `/feat`, not the evidence bar

Replace the diagnosis-only/planning-only ending with ordered stages that finish in implementation and verification for Direct/Focused work. Keep root-cause evidence, candidate comparison, minimal change, test-first implementation for features, relevant checks, and honest reporting. A missing symptom/feature still causes one clarifying question. The removed behavior is the unconditional confirmation pause before clear, local, reversible work, not the agent's ability to ask when information or authorization is missing.

### Treat asking as a targeted branch at the choice stage

The prompt tells the agent to choose from evidence and continue when the smallest sufficient option is clear. It may pause only when requirements or scope are ambiguous, requirements conflict, options depend on user preference, authorization is missing, or the change carries material risk. It still explores the options before asking. When it asks, it asks one concrete question about that decision and does not implement ahead of the answer.

### Keep OpenSpec ownership for linked Full changes

Linked `/fix` and `/feat` still triage complexity first. Direct and Focused work stays in conversation and proceeds through implementation. A Full change uses OpenSpec as the sole writer of proposal, spec, design, and task artifacts and follows OpenSpec's planning/apply boundary, including pausing for confirmation or a new request where that boundary requires it. This keeps the upstream OpenSpec workflow intact and avoids a second plan.

### Align purpose-specific commands and copy

- `/review`: keep scope, reading, verification, and reporting stages; remove the mandatory ask-to-apply ending; never edit.
- `/init`: make locate, gather, choose content, write, and verify explicit; ask only when the repository target or instructions are genuinely ambiguous.
- `/simplify`: present scope, candidate cleanup, safe choice, apply, verify, and report as ordered stages; retain its existing stop conditions for unclear scope or changes that would alter behavior, contracts, or expected test outcomes.
- Update registration descriptions, immediate acknowledgments, and README entries for the affected commands so they no longer promise a confirmation gate for routine work. Update the existing prompt, registration, link, and policy tests, adding stage-order and autonomy assertions.

## Risks / Trade-offs

- Prompt text cannot guarantee model behavior → tests lock the instructions and state the ask conditions; report real-DSH behavior separately from prompt-contract verification.
- Removing a routine gate lets the agent act on a wrong local choice → require root-cause evidence, explicit alternatives, minimal reversible change, relevant checks, and explicit ask triggers; keep OpenSpec ownership for Full changes.
- Linked and standalone or per-command wording can drift → assert the staged contract in each prompt test and the linked-policy test without introducing a shared prompt abstraction.
- The working tree already contains unrelated changes → implementation touches only the scoped prompt, policy, copy, test, and README files and leaves existing work intact.

## Migration Plan

No persisted data or migration. The new guidance applies the next time a command is invoked. Roll back by restoring the previous prompt, copy, documentation, and test text; no runtime state or schema is involved.
