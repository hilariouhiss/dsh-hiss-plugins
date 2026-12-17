# Third-party notices

The plugin bundles the unmodified OpenSpec CLI and its runtime dependency closure under vendor/openspec. Each installed package keeps its own license file. upstream.lock.json pins the exact trees.

Bundled OpenSpec skill files under lib/workflow/openspec-skills are generated from the pinned CLI templates; see lib/workflow/openspec-skills-NOTICE.md for source and license.

Retained Superpowers skill snapshots are under lib/workflow/upstream with their upstream license/source recorded in upstream.lock.json. Plugin-authored wrapper skills are not upstream copies.

Bundled Ponytail skills under lib/ponytail/skills are verbatim upstream v4.9.0 copies; see lib/ponytail/ponytail-NOTICE.md for source and license.

Runtime dependency @colbymchenry/codegraph@1.6.7 and its installed platform bundle are MIT-licensed CodeGraph software; the plugin launches the bundled executable only as a subprocess from its own dependency tree.

## Bundled OpenSpec and dependencies

- @inquirer/ansi@2.1.2 — MIT
- @inquirer/checkbox@5.3.2 — MIT
- @inquirer/confirm@6.4.2 — MIT
- @inquirer/core@12.1.2 — MIT
- @inquirer/editor@5.5.1 — MIT
- @inquirer/expand@5.2.2 — MIT
- @inquirer/external-editor@3.1.2 — MIT
- @inquirer/figures@2.1.1 — MIT
- @inquirer/input@5.2.2 — MIT
- @inquirer/number@4.3.2 — MIT
- @inquirer/password@5.3.2 — MIT
- @inquirer/prompts@8.8.2 — MIT
- @inquirer/rawlist@5.4.2 — MIT
- @inquirer/search@4.4.2 — MIT
- @inquirer/select@5.3.2 — MIT
- @inquirer/type@4.3.2 — MIT
- @isaacs/fs-minipass@4.0.1 — ISC
- ansi-regex@6.6.0 — MIT
- balanced-match@4.0.4 — MIT
- brace-expansion@5.1.4 — MIT
- chalk@6.0.1 — MIT
- chardet@2.2.0 — MIT
- chownr@3.0.0 — BlueOak-1.0.0
- cli-cursor@5.0.0 — MIT
- cli-spinners@3.4.0 — MIT
- cli-width@4.1.0 — ISC
- commander@14.0.3 — MIT
- cross-spawn@7.1.2 — MIT
- diff@9.0.0 — BSD-3-Clause
- fast-string-truncated-width@3.0.3 — MIT
- fast-string-width@3.0.2 — MIT
- fast-wrap-ansi@0.2.4 — MIT
- fdir@6.5.0 — MIT
- get-east-asian-width@1.7.0 — MIT
- iconv-lite@0.7.3 — MIT
- is-interactive@2.0.0 — MIT
- is-unicode-supported@2.1.0 — MIT
- isexe@2.0.0 — ISC
- log-symbols@7.0.1 — MIT
- mimic-function@5.0.1 — MIT
- minipass@7.1.3 — BlueOak-1.0.0
- minizlib@3.1.0 — MIT
- mute-stream@3.0.0 — ISC
- nostics@1.4.0 — MIT
- onetime@7.0.0 — MIT
- ora@9.4.1 — MIT
- path-key@3.1.1 — MIT
- picomatch@4.0.7 — MIT
- restore-cursor@5.1.0 — MIT
- safer-buffer@2.1.2 — MIT
- shebang-command@2.0.0 — MIT
- shebang-regex@3.0.0 — MIT
- signal-exit@4.1.0 — ISC
- skills@1.9.1 — MIT
- stdin-discarder@0.3.2 — MIT
- string-width@8.3.0 — MIT
- strip-ansi@7.2.0 — MIT
- tar@7.5.24 — BlueOak-1.0.0
- tinyglobby@0.2.17 — MIT
- which@2.0.2 — ISC
- yallist@5.0.0 — BlueOak-1.0.0
- yaml@2.9.1 — ISC
- yoctocolors@2.2.0 — MIT
- zod@4.6.7 — MIT
