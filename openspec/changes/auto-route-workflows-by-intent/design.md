# Design

## Context

DSH gives every session a catalog of model-invocable skills and instructs the model to load a skill whose description clearly matches the task. Workflow and ponytail skills are already registered that way, and the always-on `workflow:adoption` policy in `lib/workflow/policy.js` tells the model to use `hiss-workflow` for triage. The extend row's `/fix`, `/feat`, `/review`, and `/init` procedures exist only behind host command handlers, and `simplify` is registered with `modelInvocable: false`. Natural-language requests therefore do not select those existing procedures.

Extend currently injects only `commands` and optionally `skills`; the workflow row owns the always-on routing policy and can be toggled independently. The manual fix and feature commands use the linked workflow prompt when the workflow row is live and standalone prompts otherwise.

## Goals / Non-Goals

**Goals:**

- Make fix, feature, review, init, and simplify discoverable and loadable by the model from natural-language intent.
- State the routing expectation in the always-on unified workflow policy while retaining DSH's native catalog matching as the mechanism.
- Reuse the existing staged procedures and safeguards instead of maintaining a second copy of the workflow rules.
- Keep explicit commands, direct instructions, and deterministic control commands working as before.

**Non-Goals:**

- No keyword or regex intent classifier, no message interception hook, no hidden automatic command dispatch.
- No new command, dependency, setting, vendor edit, or change to OpenSpec initialization rules.
- No automatic execution of `/workflow` controls/migration or `/ponytail` level switching.
- No automatic invocation of arbitrary user or project skills beyond DSH's normal catalog behavior.

## Decisions

### Use DSH model-invocable runtime skills instead of a host-side intent detector

DSH already advertises model-invocable skills and tells the model to call the `skill` tool when the task clearly matches a description. Registering the existing procedures as runtime skills lets the model judge intent with its full context, adds no hook or interception risk, and keeps the behavior inside the plugin's normal skill lifecycle. A host classifier would be brittle across languages and would need a new pre-step hook and permission surface.

### Register fix, feat, review, init as prefixed model-only skills and simplify as both user and model invocable

Use skill names `hiss-fix`, `hiss-feat`, `hiss-review`, `hiss-init`, and the existing `simplify`. The `hiss-` names avoid silently replacing common user-level skill names such as `fix` or `review`. The four model-only skills get `{ modelInvocable: true, userInvocable: false }` so their existing slash commands remain the only user-facing entry points and no duplicate user commands are advertised. `simplify` keeps its existing runtime name and DSH native user-invocable path; changing its invocation policy to `{ modelInvocable: true, userInvocable: true }` adds automatic selection without changing `/simplify`. This supersedes the earlier user-only invocation choice for simplify.

### Share the staged procedure text between commands and automatic skills

Extract the stage bodies in the fix, feature, and review prompt modules so the manual prompt builder and a new natural-language skill builder render the same stage instructions. The skill builders treat the user's request as the symptom, feature, or review target and omit manual-command fallback wording such as "No symptom was supplied with /fix". Init reuses the existing prompt with the current-session working-directory fallback. The simplify skill body is updated to apply to a direct natural-language cleanup request as well as `/simplify`.

### Keep the workflow and OpenSpec policy authoritative

Add an intent-routing paragraph to `WORKFLOW_POLICY`: use natural-language intent, load a clearly matching model-invocable workflow skill directly, keep explicit commands/instructions first, and do not force a workflow on ordinary questions or unrelated requests. Because workflow may be off, the automatic skill descriptions must carry their own trigger intent; DSH's native catalog instruction then suffices without the workflow row. When workflow is active, the existing triage and ownership policy still applies to an automatically loaded fix or feature skill; the skill content also reminds the agent to let active `hiss-workflow` triage decide Direct/Focused/Full and to respect OpenSpec's apply boundary for Full changes.

### Keep ownership in extend and leave existing rows untouched

Extend registers all five skills through its existing optional `skills` injection; commands stay registered through `commands`, and missing `skills` only removes automatic workflows. The workflow row only gains the routing paragraph in its always-on policy. OpenSpec, `hiss-workflow`, and ponytail skills are already model-invocable and need no registration change. The package README documents automatic intent selection, the retained manual commands, and the updated simplify invocation policy.

## Risks / Trade-offs

- A model may over-select a workflow for an incidental mention → descriptions name explicit action intents (fix/implement/review/simplify/document), the policy forbids forced use for ordinary questions, and explicit user instructions keep priority.
- Automatic skill text could drift from command prompts → shared stage builders and tests assert both paths keep the same ordered stages, ask triggers, evidence rules, and purpose boundaries.
- Making simplify model-invocable could lead to unrequested cleanup edits → keep its scope rules, targeted-ask triggers, behavior/contract/coverage safeguards, and the policy ban on forcing a flow.
- DSH lets project-level skills outrank runtime skills, while runtime skills outrank user-level and custom skills → use `hiss-` prefixed names for the new skills to avoid shadowing common user-level names, document that project-level same-name skills can still override them, and note that `simplify` keeps its existing runtime name and precedence.
- Prompt-contract tests cannot prove a live model will pick the right skill every time → validate the catalog/registration mechanically and, where available, observe real DSH behavior separately in the verification report.

## Migration Plan

No persisted data or migration. The new skills take effect on the next plugin load and are removed when extend is disabled. Rollback removes the automatic skill registrations, restores simplify's user-only invocation policy, and removes the routing paragraph and related tests/docs.
