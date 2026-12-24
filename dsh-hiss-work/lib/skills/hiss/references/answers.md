# Answers to common questions

Check an answer against the project tree and the CLI's own output before you rely on a flag.

## Where things live

- `.hiss/specs/<capability>/spec.md`: how the system behaves today, as requirements with scenarios.
- `.hiss/changes/<name>/`: one planned change. Usually `proposal.md`, `specs/` (the spec updates), `design.md` (optional), and `tasks.md`.
- `.hiss/changes/archive/`: finished changes.
- `.hiss/config.yaml`: the project's schema, shared context, artifact rules, and apply/archive guidance.

## Checking things

- What is in progress: `hiss-cli list`. The specs: `hiss-cli list --specs`.
- Where one change stands: `hiss-cli status --change "<name>"`.
- Read a change or a spec: `hiss-cli show "<name>"`.
- Check the files are well formed: `hiss-cli validate "<name>"`, or `hiss-cli validate --all`.
- Print the bundled CLI version: `hiss-cli version`.

## Setting things up

- Set up a project: `hiss-cli init`. Run it only when the active dsh-hiss-work initialization guidance or the user explicitly authorizes it.
- The plugin bundles the CLI and all thirteen OpenSpec skills; there is no separate install, selection, or skill refresh step.

## Something is wrong

- Report the failing command's message and recovery guidance. The first-party CLI returns a machine-readable error when it cannot proceed; there is no separate diagnostics command.
