# Tasks

## 1. Add always-on intent-routing policy

- [x] 1.1 Update `dsh-hiss-plugins/test/workflow/policy.test.js` first to require the adoption policy to state natural-language intent routing, loading a clearly matching model-invocable workflow skill through the `skill` tool without asking for a slash command, explicit-command/instruction priority, and no forced workflow for ordinary questions or unrelated requests. Run `node --test test/workflow/policy.test.js` from `dsh-hiss-plugins` and confirm the new assertions fail.
- [x] 1.2 Add the routing paragraph to `WORKFLOW_POLICY` in `dsh-hiss-plugins/lib/workflow/policy.js` while keeping the existing triage, OpenSpec ownership, and initialization rules intact; rerun `node --test test/workflow/policy.test.js` until green.
- [x] 1.3 Document the natural-language workflow entry, explicit-command priority, and non-forced routing in the workflow/introduction sections of `dsh-hiss-plugins/README.md`; reread the changed sections against the policy text and confirm no stale claim that workflows start only through slash commands remains.

## 2. Expose fix and feature workflows as automatic model skills

- [x] 2.1 Extend `dsh-hiss-plugins/test/extend/fix-prompt.test.js` and `feat-prompt.test.js` first with assertions for natural-language automatic skill content: it treats the user's request as the symptom or feature request, keeps the same ordered stages and ask/verification rules as the manual prompt, omits the manual "no symptom supplied" fallback, and tells the agent to respect active `hiss-workflow` triage and OpenSpec's Full-change apply boundary. Run those two test files and confirm the new assertions fail.
- [x] 2.2 Extract shared stage bodies in `dsh-hiss-plugins/lib/extend/fix-prompt.js` and `feat-prompt.js`, add the natural-language skill builders, and confirm both manual prompt tests and new skill-content tests pass.
- [x] 2.3 Update `dsh-hiss-plugins/test/extend/index.test.js` first to expect model-only `hiss-fix` and `hiss-feat` skills with automatic-intent descriptions and staged content alongside the existing host commands; run the test and confirm it fails. Then register them through extend's optional `skills` injection in `lib/extend/index.js` with `{ modelInvocable: true, userInvocable: false }`, and rerun the extend registration tests until green.
- [x] 2.4 Update the `/fix` and `/feat` entries and the extend/workflow-link note in `dsh-hiss-plugins/README.md` to state that clear natural-language intent selects the same workflow without typing the command; verify the wording matches the new skill descriptions and rerun the extend tests.

## 3. Expose review, init, and simplify workflows as automatic model skills

- [x] 3.1 Update `dsh-hiss-plugins/test/extend/review-prompt.test.js`, `init-prompt.test.js`, `simplify-skill.test.js`, and `index.test.js` first: review and init gain natural-language skill builders registered as model-only, simplify becomes model- and user-invocable with a description and intro covering natural-language cleanup requests, and all read-only/AGENTS-only/behavior-and-coverage safeguards remain. Run those tests and confirm the new assertions fail.
- [x] 3.2 Add the natural-language review/init skill builders and update `simplifySkill` wording/policy; register `hiss-review`, `hiss-init`, and `simplify` through extend's optional `skills` injection and update `test/extend/workflow-link.test.js` expected skill names so all five automatic skills exist independently of the workflow link. Run the prompt, registration, and workflow-link tests until green.
- [x] 3.3 Update the `/review`, `/init`, and `/simplify` entries and skill-registration notes in `dsh-hiss-plugins/README.md` to state automatic intent selection, model-and-user invocation for simplify, and the retained boundaries; verify the README matches the registered skill names/policies and rerun the extend tests.

## 4. Verify the complete change

- [x] 4.1 From `dsh-hiss-plugins`, run the focused policy, prompt, registration, and workflow-link tests, then the full package suite with `pnpm test` (or `node --test-isolation=none --test` if sandbox restrictions cause `spawn EPERM`); record the actual command and pass/fail counts.
- [x] 4.2 From the repository root, run the bundled CLI `openspec validate auto-route-workflows-by-intent --strict --json` and `git diff --check`; confirm zero validation issues and no unrelated changes.
- [x] 4.3 Inspect the final diff and confirm only the scoped extend prompt/registration, workflow policy, tests, README, and OpenSpec files changed; run `pnpm smoke` if the environment permits and report prompt-contract verification separately from live-model intent-selection behavior.

## Workflow follow-up

- Observe natural-language requests selecting matching workflows in a real DSH session, then review and archive the OpenSpec change.
