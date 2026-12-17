# Proposal

## Why

The Superpowers skills are bundled, but Ponytail still requires a separately installed `ponytail` skill and OpenSpec only bundles its CLI, not its workflow skills. Removing global or project skill installations therefore leaves the Ponytail prompt and `/ponytail` command unable to load a skill, and leaves OpenSpec without its `openspec*` skill set.

## What Changes

- Bundle the six upstream Ponytail skills (`ponytail`, `ponytail-review`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`) inside the plugin and register them as runtime skills while the Ponytail row is active.
- Bundle the complete OpenSpec 2.4.1 skill set generated from the pinned CLI's templates: `openspec`, `openspec-explore`, `openspec-propose`, `openspec-new-change`, `openspec-continue-change`, `openspec-ff-change`, `openspec-update-change`, `openspec-apply-change`, `openspec-verify-change`, `openspec-sync-specs`, `openspec-archive-change`, `openspec-bulk-archive-change`, and `openspec-onboard`.
- Make every bundled OpenSpec skill point at the bundled CLI without relying on `PATH` or a globally installed OpenSpec skill set, while keeping `hiss-workflow`, `/openspec`, OpenSpec planning ownership, and the existing feature switches unchanged.
- Extend upstream synchronization, lock verification, attribution notices, tests, and documentation for the bundled skill files.

## Capabilities

### New Capabilities

- `bundled-skills`: Plugin-owned runtime skill sets for Ponytail and OpenSpec that load without external skill installations and keep their existing feature boundaries.

### Modified Capabilities

None.

## Impact

- `dsh-hiss-plugins/lib/ponytail/` and `dsh-hiss-plugins/lib/workflow/`
- Bundled skill assets under those modules, `upstream.lock.json`, `THIRD_PARTY_NOTICES.md`, `scripts/sync-upstream.mjs`
- Workflow and Ponytail contract tests plus package and repository documentation
- No manifest rows, switches, commands, dependencies, persisted state, migration, or vendor source changes
