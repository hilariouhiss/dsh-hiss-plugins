# OpenSpec skills attribution

`upstream/openspec/<name>/` keeps the verbatim upstream baseline of each of
the thirteen OpenSpec skills the plugin derives from. The runtime registers
only the first-party derived versions under `lib/skills/<name>/`; nothing
under `upstream/` is ever registered. The baseline is generated from the skill
templates shipped in the pinned `@fission-ai/openspec@2.4.1` npm tarball using
that package's shared-skill reference transformation and volatile `generatedBy`
frontmatter stripping.

- Upstream repository: https://github.com/Fission-AI/OpenSpec
- Pinned npm package: `@fission-ai/openspec@2.4.1`
- License: MIT
- Baseline skills: `openspec`, `openspec-explore`, `openspec-propose`, `openspec-new-change`, `openspec-continue-change`, `openspec-ff-change`, `openspec-update-change`, `openspec-apply-change`, `openspec-verify-change`, `openspec-sync-specs`, `openspec-archive-change`, `openspec-bulk-archive-change`, `openspec-onboard`
- Registered runtime skills: `hiss`, `hiss-explore`, `hiss-propose`, `hiss-new-change`, `hiss-continue-change`, `hiss-ff-change`, `hiss-update-change`, `hiss-apply-change`, `hiss-verify-change`, `hiss-sync-specs`, `hiss-archive-change`, `hiss-bulk-archive-change`, `hiss-onboard`
- Baseline changes: none. `upstream/openspec/` is the verbatim generated snapshot and keeps the upstream skill names and bytes.

Derived first-party changes in `lib/skills/`:

- Registered the derived skills under new names: upstream `openspec` is registered as `hiss`, and each upstream `openspec-<x>` is registered as `hiss-<x>`. The registered-name rename changes no baseline; `upstream.lock.json` keys each derived skill by its registered name and `scripts/sync-upstream.mjs` maps registered names to upstream baseline names.
- Rewrote tool-name references to the first-party CLI: command examples use `hiss-cli`, project paths use `.hiss/` and change metadata uses `.hiss.yaml`, while OpenSpec stays the method name.
- Removed the branches for stores, worksets, lifecycle hooks, presets, feedback, dashboards and config profiles, including every command example for them.
- Dropped "if that skill is installed" conditions and older-CLI fallbacks; all thirteen skills ship together with the plugin.
- Reduced command examples to the first-party CLI command set (`init`, `context`, `list`, `show`, `status`, `instructions`, `new change`, `validate`, `archive`, `sync specs`, `version`) and the single built-in `spec-driven` schema.
- Pointed initialization permission at the active `dsh-hiss-work` initialization guidance or an explicit user request.
- Never hardcodes an absolute CLI path; runtime registration prepends the generated bundled-CLI prefix note in `bundledHissSkills(cliCommand)`.
- Kept the method content otherwise unchanged.

The upstream license follows.

MIT License

Copyright (c) 2025 FISSION AI INC

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
