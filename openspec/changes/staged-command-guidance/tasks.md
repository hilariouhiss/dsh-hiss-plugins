# Tasks

## 1. Stage `/fix` end to end

- [x] 1.1 Update `dsh-hiss-plugins/test/extend/fix-prompt.test.js` first to require ordered root-cause, solution-exploration, choice, and implementation stages; evidence and candidate comparison; autonomous progress for clear local work; targeted questions only when needed; no mandatory confirmation gate; keep symptom trimming and bare-invocation clarification. Run `node --test test/extend/fix-prompt.test.js` from the package directory and confirm the new assertions fail against the current prompt.
- [x] 1.2 Rewrite `dsh-hiss-plugins/lib/extend/fix-prompt.js` to satisfy 1.1 and rerun `node --test test/extend/fix-prompt.test.js` until green.
- [x] 1.3 Update the `/fix` description and acknowledgment in `dsh-hiss-plugins/lib/extend/index.js`, their assertions in `test/extend/index.test.js`, and the `/fix` entry in `dsh-hiss-plugins/README.md`; run the extend index test and confirm the README describes staged end-to-end behavior without a routine confirmation promise.

## 2. Stage `/feat` end to end

- [x] 2.1 Update `dsh-hiss-plugins/test/extend/feat-prompt.test.js` first to require ordered understanding, design exploration, choice, test-first implementation, and verification stages; evidence-based autonomous choice with targeted questions; preserved acceptance and risk requirements; no planning-only gate. Run `node --test test/extend/feat-prompt.test.js` and confirm the new assertions fail against the current prompt.
- [x] 2.2 Rewrite `dsh-hiss-plugins/lib/extend/feat-prompt.js` to satisfy 2.1 and rerun `node --test test/extend/feat-prompt.test.js` until green.
- [x] 2.3 Update the `/feat` description and acknowledgment in `dsh-hiss-plugins/lib/extend/index.js`, their assertions in `test/extend/index.test.js`, and the `/feat` entry in `dsh-hiss-plugins/README.md`; run the extend index test and confirm the README describes staged end-to-end behavior without a routine confirmation promise.

## 3. Align linked workflow prompts

- [x] 3.1 Update `dsh-hiss-plugins/test/workflow/policy.test.js` first to require linked `/fix` and `/feat` prompts to carry the same staged and ask-only-when-needed contract, preserve triage and the bundled CLI, let Direct/Focused proceed without a routine gate, and keep OpenSpec ownership and its apply boundary for Full changes. Run `node --test test/workflow/policy.test.js` and confirm the new assertions fail against the current prompt.
- [x] 3.2 Update `commandPrompt` in `dsh-hiss-plugins/lib/workflow/policy.js` to satisfy 3.1, then rerun the policy test and `test/extend/workflow-link.test.js` until green.
- [x] 3.3 Update the package README workflow-link and `/fix`/`/feat` notes to state the staged flow, the Direct/Focused no-durable-plan rule, and the Full OpenSpec boundary; verify the wording against the policy test assertions and confirm no outdated confirmation-gate copy remains in those sections.

## 4. Apply the staged rule to `/review`, `/init`, and `/simplify`

- [x] 4.1 Update `dsh-hiss-plugins/test/extend/review-prompt.test.js`, `init-prompt.test.js`, and `simplify-skill.test.js` first to require ordered stages, progression without a routine confirmation pause, and targeted asking; keep review read-only, init limited to `AGENTS.md`, and simplify preserving behavior, contracts, and coverage. Run those three test files and confirm the new assertions fail where the current prompts lack the rule.
- [x] 4.2 Update `dsh-hiss-plugins/lib/extend/review-prompt.js`, `init-prompt.js`, and `simplify-skill.js` to satisfy 4.1, then rerun all three prompt tests until green.
- [x] 4.3 Update the `/review`, `/init`, and `/simplify` entries in `dsh-hiss-plugins/README.md` to describe the staged flow and retained purpose boundaries; confirm the README matches the prompts and rerun the extend registration and skill tests.

## 5. Verify the change

- [x] 5.1 From `dsh-hiss-plugins`, run the focused prompt, registration, link, and policy tests, then the full package suite with `pnpm test` (or `node --test-isolation=none --test` if sandbox child-process restrictions hit `spawn EPERM`); record the actual command and result.
- [x] 5.2 From the repository root, run the bundled CLI `openspec validate staged-command-guidance --strict --json`; confirm zero errors and warnings.
- [x] 5.3 Inspect the final diff and confirm only the scoped prompt, policy, copy, test, README, and OpenSpec files changed and unrelated work was preserved; report prompt-contract verification separately from real-model behavior and run a real DSH smoke of `/fix` and `/feat` in a disposable fixture if the environment permits.

## Workflow follow-up

- Observe the staged command behavior in a real DSH session and archive the OpenSpec change after review and any required follow-up verification.
