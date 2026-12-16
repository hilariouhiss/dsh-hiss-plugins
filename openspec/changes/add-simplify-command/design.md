# Design

## Context

See `proposal.md` for motivation and `specs/simplify-command/spec.md` for the behavior contract. The extend row currently owns four host commands and is toggleable independently of workflow and ponytail. DSH already exposes user-invocable skills as `/<name>`: the host recognizes the literal gesture and appends the rendered skill body to that turn. Its pinned `0.3.0-rc.1` skill API supports runtime registration with invocation policy.

## Goals / Non-Goals

**Goals:**

- Reuse DSH's native user-invoked skill path for `/simplify [target or focus]`.
- Ship one concise, attributed instruction artifact covering wording, terminology, code, tests, and verification.
- Keep simplify independent of workflow and preserve all existing extend commands when optional services are absent.

**Non-Goals:**

- No new bundle row, feature switch, persisted setting, formatter, linter, or deterministic rewriter.
- No repository-wide automatic cleanup and no replacement for `/review`.
- No changes to host-command echo/prompt hiding, vendor snapshots, or upstream lock.

## Decisions

### Use a user-invocable runtime skill instead of a host command

Register one runtime skill named `simplify` from extend with `invocation: { modelInvocable: false, userInvocable: true }`. DSH already lists user-invocable skills in `/` suggestions and injects the body when the user types `/simplify`. A host command would duplicate that path and require a handler, client echo list, hidden prompt source, and more tests. Model-only invocation is disabled because the feature is an explicit command, not an always-on policy.

### Register through optional skills injection

Keep extend's required injection as `commands`; register simplify through `ctx.inject(["skills"], ...)`. This preserves the existing commands on hosts without the optional service and mirrors how `/init` treats `workingDirectory`. Registration naturally follows the extend row's lifecycle, so disabling extend removes the skill.

### Adapt Legend Skills as the single attributed base

Legend Skills `simplify` (MIT) has the closest coverage of behavior-preserving code, documentation, and test simplification, including checking remaining tests before removing coverage. Keep the authoritative notice and pinned source beside the skill in `lib/extend/simplify-NOTICE.md`. Adapt rather than verbatim-vendor: focus on explicit command scope, add Chinese/English prose and terminology rules, and keep the verification/report short. Other candidates were rejected because they cover code only, depend on unrelated methods, or lack a reusable license.

### Separate skill metadata from registration

Place the pure skill definition in `lib/extend/simplify-skill.js`; keep `lib/extend/index.js` as the host seam. This matches the existing split between pure prompt text and host wiring and lets prompt-contract tests run without host imports.

## Risks / Trade-offs

- Project-level skills can shadow the runtime skill and a same-name host command wins → document this as DSH's normal priority; the project intentionally keeps native override behavior.
- Prompt rules cannot guarantee model discipline or output quality → state clear guardrails, verification, and honest reporting; require a real DSH fixture smoke because unit tests only cover registration and instruction content.
- Test simplification can accidentally weaken coverage → require proof that remaining tests catch a deliberate fault before removing or merging coverage, and keep behavior changes out of cleanup.
- Upstream adaptations can drift or lose attribution → pin the source commit and retain the MIT notice next to the shipped skill.

## Migration Plan

No migration. Existing profiles gain `/simplify` when extend is active and the host provides skills; disabling extend removes it. Rollback deletes the new runtime registration and supporting skill/notice files.
