# OpenSpec skills attribution

`lib/workflow/openspec-skills/**` is generated from the skill templates shipped
inside the pinned `@fission-ai/openspec@2.4.1` package, using that package's
shared-skill reference transformation and volatile `generatedBy` frontmatter
stripping. The files are shipped as static runtime skill assets; the vendored
CLI remains a subprocess-only dependency.

- Upstream repository: https://github.com/Fission-AI/OpenSpec
- Pinned package: `@fission-ai/openspec@2.4.1`
- Generated from: `dist/core/skill-installer.js` `expectedSkillFiles("2.4.1")`
- Skills: `openspec`, `openspec-explore`, `openspec-propose`, `openspec-new-change`, `openspec-continue-change`, `openspec-ff-change`, `openspec-update-change`, `openspec-apply-change`, `openspec-verify-change`, `openspec-sync-specs`, `openspec-archive-change`, `openspec-bulk-archive-change`, `openspec-onboard`
- Changes: wording is preserved; runtime registration prepends the bundled CLI command note.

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
