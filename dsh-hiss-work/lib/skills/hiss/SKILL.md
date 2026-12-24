---
name: hiss
description: The starting point for anything OpenSpec. Use for any edit to .hiss/config.yaml, even a single rule. Use when the user asks for OpenSpec work without naming a skill, is unsure how to do something in OpenSpec, asks where a change stands or what to do next, or asks for several OpenSpec steps at once. Also use when the user says "hiss" and no more specific OpenSpec skill fits.
allowed-tools: Bash(hiss-cli:*)
license: MIT
compatibility: Requires the bundled dsh-hiss-work hiss-cli.
metadata:
  author: openspec
  version: "1.0"
  references: "0d38a532e6f8"
---

OpenSpec helps people and coding agents agree on what software should do, and keeps that agreement true as the code changes. Each change is planned as an update to the specs, reviewed before code is written, and merged into them once it is built.

Use the reference or workflow skill that matches the request.

**How OpenSpec fits together**

- `.hiss/specs/` says how the system behaves today.
- `.hiss/changes/<name>/` holds one planned change: its proposal, spec updates, design and tasks.
- A change usually goes: explore (optional), propose, apply, verify (optional), archive. Archiving updates the specs and moves the change to `.hiss/changes/archive/`.

**Project check:** These steps expect a project that already uses OpenSpec. Before the first step that writes anything (`new change`, `archive`, `sync specs`, or authoring an artifact file), confirm the project has a root: run `hiss-cli list --json`. Read the JSON even if the command exits non-zero.

If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

If `root` is an object, continue. If `"root": null`, never create the root as a side effect of a read-only command: do not hand-create `.hiss/` files, and do not let a command create it. Run `hiss-cli init` only when the active dsh-hiss-work initialization guidance or the user explicitly authorizes it. Otherwise stop and ask the user how to proceed.

**Read the matching reference**

- Status or next steps → `references/where-things-stand.md`
- Writing or editing project guidance in `.hiss/config.yaml` or `config.yml` → `references/project-config.md`
- General help, setup or troubleshooting → `references/answers.md`

**Pick the skill**

When the user asks for work, find the row that matches, then use that skill and follow its steps.

| The user wants to | Use |
|---|---|
| think an idea or problem through before deciding what to build | `hiss-explore` |
| describe what to build and get the whole plan: proposal, specs, design, tasks | `hiss-propose` |
| start a change and write its plan one artifact at a time | `hiss-new-change` |
| write the next artifact of a change | `hiss-continue-change` |
| write every remaining artifact of a change at once | `hiss-ff-change` |
| revise the plan of an existing change | `hiss-update-change` |
| implement the tasks of a change | `hiss-apply-change` |
| check the code against a change before archiving it | `hiss-verify-change` |
| update the main specs from a change and keep the change open | `hiss-sync-specs` |
| finish a change and archive it | `hiss-archive-change` |
| archive several finished changes at once | `hiss-bulk-archive-change` |
| take a guided first run through OpenSpec | `hiss-onboard` |

- If the request could mean more than one row, ask which, naming the choices.
- All thirteen OpenSpec skills ship together with the plugin; do not substitute another workflow unless the user explicitly requests an alternative.

**Several steps at once**

For requests with several steps, such as "implement this change, then archive it", run them in order, one skill at a time. Follow each skill's instructions and finish it before starting the next. Stop if a skill needs user input, and explain what remains.
