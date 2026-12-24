# Superpowers skills attribution

`upstream/superpowers/<name>/` keeps the verbatim upstream baseline of each
skill the plugin derives from. The runtime registers only the first-party
derived versions under `lib/skills/<name>/`; nothing under `upstream/` is ever
registered.

- Upstream repository: https://github.com/obra/superpowers
- Pinned commit: `522986dabe61efd8bee711a6ffe30df679cf6195`
- License: MIT
- Skills: `test-driven-development`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `using-git-worktrees`, `finishing-a-development-branch`, `diagnosing-superpowers`, `dispatching-parallel-agents`, `writing-skills`
- Baseline changes: none. `upstream/superpowers/` is the verbatim upstream snapshot at the pinned commit.

Derived first-party changes in `lib/skills/`:

- Replaced every `superpowers:<skill>` reference with the plugin's bare skill name.
- Removed `docs/superpowers` spec/plan and `.superpowers/` planning-scratch guidance; durable planning routes to the unified workflow and OpenSpec.
- Adapted host-specific skill directories and update guidance to DeepSeek Harness (`~/.dsh/skills/`, `.dsh/skills/`).
- Retargeted `diagnosing-superpowers` — its subject, workspace, prompts, templates, issue links and redaction policy — to the `dsh-hiss-work` skill pack and this repository, and its session-diagnosis workspace to `~/.dsh-hiss-work/diagnosing-superpowers/`.
- Rewrote `writing-skills` host-specific skill directories, testing reference names, and the helper script's graphviz install hints for DSH; no marketplace or global CLI install steps remain.
- Kept all method content otherwise unchanged.

The upstream license and attribution follow.

MIT License

Copyright (c) 2025 Jesse Vincent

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
