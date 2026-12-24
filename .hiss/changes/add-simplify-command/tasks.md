# Tasks

## 1. Register simplify from extend

- [x] 1.1 Extend `test/extend/index.test.js` and `test/extend/workflow-link.test.js` with failing expectations for one user-invocable `simplify` skill, no new host command, optional `skills` registration, and workflow independence; run those tests and confirm they fail for the missing registration.
- [x] 1.2 Add the runtime registration through optional `skills` injection and confirm the extend registration tests pass without changing existing command behavior.

## 2. Ship the simplify skill contract

- [x] 2.1 Add failing tests proving the skill definition covers explicit user-only metadata, scoped defaults, Chinese/English wording, terminology protection, behavior-preserving code, coverage-preserving tests, verification/reporting, and the shipped attribution notice.
- [x] 2.2 Add the adapted skill definition and Legend Skills MIT notice, and confirm the new skill tests and extend tests pass.

## 3. Update user-facing copy and documentation

- [x] 3.1 Update client copy tests, extend card copy, both READMEs, and `AGENTS.md` to include `/simplify` and its native-skill behavior; confirm client, manifest, and patch tests pass.

## 4. Verify the change

- [x] 4.1 Run the complete offline package test suite and upstream lock check, then validate the OpenSpec change.
- [x] 4.2 Run the real-install smoke command when network, pnpm, and dsh are available, and report any real DSH interaction that could not be exercised.

## Workflow follow-up

- Exercise `/simplify` in a disposable DSH profile on a bilingual fixture and confirm the visible skill invocation and scoped edits.
- Archive the OpenSpec change after review and any required follow-up verification.
