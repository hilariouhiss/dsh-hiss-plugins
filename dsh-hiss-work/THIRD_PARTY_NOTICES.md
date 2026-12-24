# Third-party notices

dsh-hiss-work registers first-party derived skills under `lib/skills/`. Their verbatim upstream baselines live under `upstream/<source>/` for provenance and sync only; no baseline is ever registered at runtime. `upstream.lock.json` records each source's pinned upstream revision and each skill's `base` and `derived` tree hashes.

## Superpowers

- Repository: https://github.com/obra/superpowers
- Pinned commit: `522986dabe61efd8bee711a6ffe30df679cf6195`
- License: MIT (Copyright (c) 2025 Jesse Vincent)
- Source notice and change list: `upstream/superpowers/NOTICE.md`
- Skills: diagnosing-superpowers, dispatching-parallel-agents, finishing-a-development-branch, receiving-code-review, requesting-code-review, systematic-debugging, test-driven-development, using-git-worktrees, verification-before-completion, writing-skills

## Ponytail

- Repository: https://github.com/DietrichGebert/ponytail
- Version: `4.9.0`
- Snapshot commit: `507b62c8e4a0de8a4e14fb9027e7331a1f3abe73`
- License: MIT (Copyright (c) 2026 dsh-ponytail contributors; portions Copyright (c) Dietrich Gebert)
- Source notice and change list: `upstream/ponytail/NOTICE.md`
- Skills: ponytail, ponytail-audit, ponytail-debt, ponytail-gain, ponytail-help, ponytail-review

## OpenSpec

- Repository: https://github.com/Fission-AI/OpenSpec
- Package: `@fission-ai/openspec@2.4.1`
- License: MIT (Copyright (c) 2025 FISSION AI INC)
- Source notice and change list: `upstream/openspec/NOTICE.md`
- Skills: openspec, openspec-apply-change, openspec-archive-change, openspec-bulk-archive-change, openspec-continue-change, openspec-explore, openspec-ff-change, openspec-new-change, openspec-onboard, openspec-propose, openspec-sync-specs, openspec-update-change, openspec-verify-change

## Legend Skills

- Repository: https://github.com/legendapp/legend-skills
- Pinned commit: `ae2899de0f3ae2f8e6242a644558c4547afcf0f0`
- License: MIT (Copyright (c) 2026 LegendApp)
- Source notice and change list: `upstream/legend-skills/NOTICE.md`
- Adapted skill: `simplify` (code-built at `lib/extend/simplify-skill.js`; no baseline tree)

## Runtime dependency

- @colbymchenry/codegraph@1.6.7 — MIT. CodeGraph and its installed platform bundle are MIT-licensed; the plugin launches the bundled executable only as a subprocess from its own dependency tree.
