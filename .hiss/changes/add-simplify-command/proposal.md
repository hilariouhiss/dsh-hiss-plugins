# Proposal

## Why

Users need one explicit cleanup command that tightens prose, makes terminology consistent, and simplifies both code and tests without changing behavior or weakening coverage. Existing cleanup skills either cover only code or need adaptation for bilingual wording and terminology, so the extend row should ship a small, attributed skill that DSH already knows how to expose as a slash command.

## What Changes

- Add a runtime skill named `simplify` to the extend row, available only to explicit user invocation as `/simplify [target or focus]`.
- Base the skill on the MIT-licensed Legend Skills `simplify` guidance and extend it with scoped Chinese and English wording, project terminology, code, test, and verification rules.
- Keep registration independent of workflow, add no host command or top-level row, and preserve the existing four commands when the optional skills service is absent.
- Record upstream provenance and update the extend description, READMEs, and repository map.

## Capabilities

### New Capabilities

- `simplify-command`: Explicit cleanup of scoped wording, terminology, code, and tests through a user-invocable runtime skill owned by extend.

### Modified Capabilities

None.

## Impact

- `dsh-hiss-plugins/lib/extend/`: new skill definition, notice, and extend registration.
- `dsh-hiss-plugins/lib/client.js`: extend card copy only; no host-command echo or prompt hiding changes.
- `dsh-hiss-plugins/test/`: extend registration/content tests and updated client expectations.
- Documentation in both READMEs and `AGENTS.md`.
- No new dependency, bundle row, feature switch, persisted data change, or breaking public API change.
