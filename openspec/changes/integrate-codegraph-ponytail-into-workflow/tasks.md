# Tasks

## 1. Lock the integrated prompt contract with failing tests

- [ ] 1.1 Extend `dsh-hiss-plugins/test/workflow/policy.test.js` with failing expectations that the always-on prompt and `hiss-workflow` skill describe optional CodeGraph investigation (use when usable, fallback, no workflow-owned init/install, no mandatory query for obvious Direct edits) and conditional Ponytail application (all paths, fallback when off/absent, no second planner or waived checks); verify the new assertions fail for the current text with `node --test test/workflow/policy.test.js`.
- [ ] 1.2 Add failing assertions that workflow command prompts inherit the policy through the always-on workflow prompt and do not duplicate or replace existing triage, planning ownership, and confirmation wording; verify the focused workflow tests fail only on the missing method guidance.

## 2. Integrate both methods into the workflow instructions and documentation

- [ ] 2.1 Update `WORKFLOW_POLICY` and `workflowSkillText` in `dsh-hiss-plugins/lib/workflow/policy.js` with the conditional CodeGraph investigation and Ponytail minimal-change rules, leaving command handlers, runtime rows, and initialization untouched; verify `node --test test/workflow/policy.test.js` passes.
- [ ] 2.2 Update `README.md`, `dsh-hiss-plugins/README.md`, and `AGENTS.md` to describe the two methods, their fallback and ownership rules, and unchanged independent controls; verify the documentation matches the shipped prompt wording and that existing manifest, client, and patch tests still pass.

## 3. Run integration checks

- [ ] 3.1 Run the complete offline package test suite (`pnpm test`, or package-local `node --test-isolation=none --test` if the sandbox rejects process spawning) and `pnpm check:upstream`; verify all pass and no manifest, row, command, setting, dependency, vendor, or initialization code changed.
- [ ] 3.2 Validate the completed OpenSpec change with the bundled CLI (`openspec validate integrate-codegraph-ponytail-into-workflow --strict`) and verify its task status and delta spec are clean.

## Workflow follow-up

- Exercise an active workflow in a disposable DSH session with CodeGraph available and again without it, then with Ponytail enabled, off, and its row disabled; confirm the prompt guides usage and fallback without changing feature state.
- Archive the OpenSpec change after implementation review and real-session verification.
