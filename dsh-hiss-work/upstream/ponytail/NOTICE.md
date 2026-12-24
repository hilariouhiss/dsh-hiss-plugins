# Ponytail skills attribution

`upstream/ponytail/<name>/` keeps the historical upstream baseline of each of
the six Ponytail skills. The runtime registers only the first-party derived
versions under `lib/skills/<name>/`; nothing under `upstream/` is ever
registered.

- Upstream repository: https://github.com/DietrichGebert/ponytail
- Upstream version: v4.9.0
- Source snapshot: commit `507b62c8e4a0de8a4e14fb9027e7331a1f3abe73` (the `4c49b3b^` tree of this repository) path `dsh-ponytail/skills/`
- License: MIT (dsh-ponytail contributors; portions Copyright (c) Dietrich Gebert)
- Skills: `ponytail`, `ponytail-review`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`
- Baseline changes: none. `upstream/ponytail/` is the verbatim historical snapshot.

Derived first-party changes in `lib/skills/`:

- Replaced host install, plugin marketplace, update and other-host trigger instructions with "bundled with dsh-hiss-work"; `/ponytail` level switching (including `lite`, `full` and `ultra`) is unchanged.
- Added the bundled-with-dsh-hiss-work attribution to the primary `ponytail` skill.
- Kept all method content otherwise unchanged.

The upstream license and attribution follow.

MIT License

Copyright (c) 2026 dsh-ponytail contributors

Portions of this work (the files under `skills/`) are derived from
"ponytail" (https://github.com/DietrichGebert/ponytail), Copyright (c)
Dietrich Gebert, released under the MIT License, and are reproduced here
verbatim.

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
