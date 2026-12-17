# Design

## Context

The workflow row registers Superpowers skills and the OpenSpec command, but OpenSpec skills are absent and the Ponytail row explicitly vendors no skills. DSH's skill registry supports in-memory runtime skills through `ctx.skills.register()`, with project entries outranking runtime entries and runtime entries outranking user entries. The pinned OpenSpec package already contains all skill templates, and the historical Ponytail plugin contains the six MIT-licensed upstream skill copies.

## Goals / Non-Goals

**Goals:**

- Make Ponytail and OpenSpec skills self-contained in the installed plugin package.
- Keep each skill set under its existing feature row and switch.
- Keep every OpenSpec command path bound to the bundled CLI, never `PATH`.
- Keep generated OpenSpec skills synchronized with the pinned vendor package and covered by the offline lock.

**Non-Goals:**

- Adding `/opsx-*` commands, new profile rows, switches, settings, or dependencies.
- Changing Ponytail level semantics, workflow triage, confirmation gates, `hiss-workflow` ownership, or OpenSpec artifacts.
- Importing vendored OpenSpec modules into the running host plugin or running OpenSpec generators at plugin load time.
- Modifying user-level or project-level installations on disk.

## Decisions

### Register bundled files as runtime skills

Add a small pure loader per feature that reads bundled `SKILL.md` files synchronously and returns definitions accepted by `ctx.skills.register()`. The Ponytail row registers six skills; the workflow row adds thirteen OpenSpec skills beside the existing skill pack. Runtime registration needs no provider instance or filesystem scan at lookup time, is undone by the row's Cordis effect, and automatically outranks user-level copies. Project-level copies retain DSH's higher priority; existing OpenSpec project-skill backup behavior stays in place.

### Keep the complete Ponytail skill set verbatim

Copy the six upstream files (`ponytail`, `ponytail-review`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`) from the repository's pinned historical `dsh-ponytail` snapshot (upstream v4.9.0) into `lib/ponytail/skills/`. Parse folded YAML descriptions without adding a dependency. Record source and MIT license in a dedicated notice. `/ponytail` still resolves through `ctx.skills.get("ponytail")`, so it loads the winning skill (including an intentional project override) and injects rendered instructions as before.

### Generate all OpenSpec skills from the pinned CLI

The pinned OpenSpec 2.4.1 package exposes `expectedSkillFiles(version)` from its `skill-installer` module. Use that generator only in development/sync code to materialize the full thirteen-skill set under `lib/workflow/openspec-skills/`, using the same shared-skill reference transformation as OpenSpec itself. Runtime only reads the resulting static files. Bundling the full set, rather than only the seven `core` profile skills, keeps the router's references resolvable regardless of a user's global OpenSpec profile.

At runtime, prepend each skill body with a short plugin note containing the absolute bundled command prefix and stating that every `openspec ...` example is shorthand for that command; never call `PATH` or install a global CLI. Point `resourceBase` at the skill directory using DSH's `{ kind: "directory", path }` shape so `openspec/references/*` resolves. Also correct the existing Superpowers snapshot's `resourceBase` to that shape, since the real host rejects the previous string form when loading a skill with resources.

### Pin and verify generated skills in the upstream workflow

`scripts/sync-upstream.mjs openspec <version>` regenerates the static skill directory after replacing the vendor tree. `upstream.lock.json` records a `bundledSkillsTreeHash` under `openspec`, and `--check` verifies it alongside the vendor tree. Keep attribution in `lib/workflow/openspec-skills-NOTICE.md` and `lib/ponytail/ponytail-NOTICE.md`, referenced from `THIRD_PARTY_NOTICES.md` and reproduced by the notice generator.

### Keep routing and existing contracts unchanged

No `/opsx-*` command is added; `/openspec`, `/feat`, `/fix`, `/workflow`, and `/ponytail` keep their handlers and output contracts. `hiss-workflow` remains the unified entry skill, `init --tools none` still avoids project-level duplicate OpenSpec skill files, and existing tests continue to guard manifest, row, client, setup, and migration behavior.

## Risks / Trade-offs

- Larger installed package and skill catalog -> Thirteen OpenSpec and six Ponytail skills add static files and catalog entries only while their rows are active; descriptions stay short and bodies load on demand.
- Bundled text drifts from upstream -> Lock hash plus sync regeneration for OpenSpec and a pinned notice for Ponytail make drift detectable; tests assert complete name sets.
- Two overlapping OpenSpec instruction surfaces (`hiss-workflow` and official skills) -> `hiss-workflow` remains the triage/ownership entry; bundled OpenSpec skills are detailed operation references and the plugin note points back to unified workflow policy.
- Project-level overrides can still shadow runtime skills -> This is DSH's documented precedence; existing OpenSpec backup shields legacy copies, and the documentation states the boundary rather than claiming deterministic enforcement.

## Migration Plan

No persisted state or installation migration. On profile reload, the active rows register their bundled skills. Disabling either row removes its registrations. Rollback removes the bundled files/registrations and restores prior documentation; user-global skills were never modified.
