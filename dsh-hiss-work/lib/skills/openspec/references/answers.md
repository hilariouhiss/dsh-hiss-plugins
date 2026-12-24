# Answers to common questions

Check an answer against the project tree and the CLI's own output before you rely on a flag.

## Where things live

- `openspec/specs/<capability>/spec.md`: how the system behaves today, as requirements with scenarios.
- `openspec/changes/<name>/`: one planned change. Usually `proposal.md`, `specs/` (the spec updates), `design.md` (optional), and `tasks.md`.
- `openspec/changes/archive/`: finished changes.
- `openspec/config.yaml`: the project's schema, shared context, artifact rules, and apply/archive guidance.

## Checking things

- What is in progress: `openspec list`. The specs: `openspec list --specs`.
- Where one change stands: `openspec status --change "<name>"`.
- Read a change or a spec: `openspec show "<name>"`.
- Check the files are well formed: `openspec validate "<name>"`, or `openspec validate --all`.
- Print the bundled CLI version: `openspec version`.

## Setting things up

- Set up a project: `openspec init`. Run it only when the active dsh-hiss-work initialization guidance or the user explicitly authorizes it.
- The plugin bundles the CLI and all thirteen OpenSpec skills; there is no separate install, selection, or skill refresh step.

## Something is wrong

- Report the failing command's message and recovery guidance. The first-party CLI returns a machine-readable error when it cannot proceed; there is no separate diagnostics command.
