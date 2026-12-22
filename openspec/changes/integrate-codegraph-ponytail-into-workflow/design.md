# Design

## Context

See `proposal.md` for motivation and `specs/workflow-methods/spec.md` for the behavior contract. The workflow row owns one always-on policy and the `hiss-workflow` skill plus engineering wrappers. Ponytail is a separate row with its own always-on, level-aware hint, `/ponytail` command, and user-discovered skill. CodeGraph tools are external to the bundle; the carrier only offers opt-in, sandboxed `codegraph init -y` when a project lacks `.codegraph/`.

## Goals / Non-Goals

**Goals:**

- Make both methods part of how the workflow investigates and implements work at every path.
- Make every method reference conditional, so the workflow stays correct when either feature is off or absent.
- Keep one owner for planning, one source for each feature's state, and the existing independent switches.

**Non-Goals:**

- Merging rows or switches, moving commands between rows, or migrating profile state.
- Bundling or vendoring Ponytail skills, managing its levels, adding a CodeGraph client or prompts section, or changing CodeGraph initialization.
- Turning prompt guidance into filesystem enforcement or changing OpenSpec artifacts, TDD requirements, or command confirmation gates.

## Decisions

### Integrate through conditional prompt policy, not runtime coupling

Extend `WORKFLOW_POLICY` with compact rules for optional CodeGraph investigation and active Ponytail guidance. Extend `workflowSkillText` with the phase-level procedure. Because the existing always-on adoption section is present for `/openspec`, linked `/feat`, and linked `/fix`, those entry points inherit the same policy without duplicated rules or changes to `lib/workflow/index.js`. It also avoids a new cross-row registry and makes each feature independently removable.

### Put CodeGraph at investigation, before broad manual search

When CodeGraph tools and a usable index exist, workflow guidance asks for graph lookup where it can locate code, trace flows, or reveal impact, especially for Focused and Full work. Results can supply evidence for escalation, after which the workflow reuses them. A Direct edit with a known target needs no mandatory graph step. When tools are absent, the project is unindexed, or the index is stale, normal project inspection continues; stale or changed files are reread from disk. The workflow never runs `codegraph init` or installs anything. The carrier's opt-in initialization remains untouched.

### Use Ponytail as the implementation method, not a stage or planner

The Ponytail row already injects the current level and instructs the model to load its skill, and it already turns off cleanly through `/ponytail off`. The workflow references that guidance only while it is active and does not copy its level, load its skill itself, or maintain another state. It names Ponytail as the preferred minimal-change discipline for coding work across all three paths, with the workflow's existing smallest-sufficient-change rule as the fallback. Triage still belongs to the workflow; Full change planning still belongs exclusively to OpenSpec; confirmation gates and required validation, tests, security, and accessibility remain in force. "Fewest files" and "shortest diff" apply only after the complete solution is known.

### Keep edits to the workflow prompt boundary

The implementation should need only the pure prompt module and its tests; no host import, new module, or command wiring is needed. Prompt-contract tests assert both the always-on and detailed skill text describe use, fallback, and ownership without claiming either feature is enabled. They also preserve existing triage and confirmation assertions. Existing manifest, Ponytail, setup, and client tests remain unchanged guards for independent switches and controls.

## Risks / Trade-offs

- Two system-prompt sections are still interpreted by a model -> Mitigation: explicitly mark Ponytail as a method under workflow ownership and name the precedence of OpenSpec, gates, and required checks; verify prompt assembly in a real session.
- A missing, stale, or partial graph can mislead investigation -> Mitigation: treat graph data as optional evidence, allow normal inspection, and reread current files before acting on stale results.
- Conditional wording could accidentally suggest Ponytail is on when disabled -> Mitigation: contract tests require an explicit fallback and the workflow never supplies a level on behalf of Ponytail.
- Prompt guarantees cannot enforce tool choice -> Mitigation: keep verification and honest reporting requirements; real-session smoke checks usage and fallback rather than claiming deterministic control.

## Migration Plan

No migration or stored-state change. On reload, an active workflow uses the updated prompt; disabling it removes the workflow guidance as before. Ponytail and CodeGraph retain their own activation and settings. Rollback restores the workflow prompt and documentation without touching either feature's state.
