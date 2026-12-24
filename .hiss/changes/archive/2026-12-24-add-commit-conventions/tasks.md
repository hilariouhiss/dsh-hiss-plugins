# Tasks

## 1. Settings keys and change notification

- [x] 1.1 Update `test/setup/settings.test.js` and `test/setup/actions.test.js` first for the two boolean keys `conventionalCommits` and `keepAChangelog`: defaults `true` when absent, invalid stored values read as `true`, `set` accepts only booleans and rejects others with `invalid-value` leaving storage unchanged, and reads include both keys; run them and confirm they fail.
- [x] 1.2 Implement the keys in `lib/setup/settings.js` (keys, defaults, normalization) and `lib/setup/actions.js` validation, add `onSettingsChange`/`notifySettingsChange` with synchronous, error-isolated listeners, and call `notifySettingsChange` after a successful settings write in `lib/setup/index.js`; rerun the tests from 1.1 until green.
- [x] 1.3 Add tests in `test/setup/index.test.js` that a successful `set` through the settings route notifies subscribers with the saved settings, a throwing subscriber does not fail the save, and unrelated writes stay silent on failure.

## 2. Convention rules, skills and live toggle

- [x] 2.1 Add `test/conventions/rules.test.js` and `test/conventions/skills.test.js` first: rule constants state the Conventional Commits header/`feat`/`fix`/blank-line/breaking-marker facts and the Keep a Changelog `CHANGELOG.md`/`Unreleased`/six types/ISO-date/newest-first facts; the two skill builders return model-only plugin skills with the documented content; `mountConventions` injects both prompt sections whose text reads a temporary settings file per assembly and returns empty text when the switch is off; skill registration and disposal follow the toggles and re-sync on a settings change without restart.
- [x] 2.2 Create `lib/conventions/rules.js` and `lib/conventions/skills.js` with the rule text and skill definitions described in `design.md` §2.
- [x] 2.3 Create `lib/conventions/index.js` with `mountConventions(ctx, options)`: prompt sections, skills sync through `ctx.inject(["skills"], …)` using the disposers of `skills.register`, hook sync through `ctx.inject(["agents"], …)`, subscription to `onSettingsChange`, `agent/created` handling and cleanup on dispose; import the hook functions from `./hooks.js` with the contract in `design.md` §4.
- [x] 2.4 Mount `mountConventions(ctx)` from `lib/index.js`, extend `test/index.test.js` for the new mount, and rerun `test/conventions/rules.test.js`, `test/conventions/skills.test.js` and `test/index.test.js` until green.

## 3. `hiss-check` validator

- [x] 3.1 Add `test/conventions/commit.test.js` and `test/conventions/check-cli.test.js` first for every commit-message rule in `design.md` §3: valid headers (`feat: x`, `fix(scope): x`, `feat!: x`, breaking footer), unknown or uppercase type, missing colon/space, empty description, missing blank line before body, auto-generated headers, comment and scissors stripping, off-switch pass-through with `--settings`, exit codes, `--json` shape and unknown-command usage.
- [x] 3.2 Implement `lib/conventions/commit.js` (pure parse/validate) and `bin/hiss-check.js` + `lib/conventions/check-cli.js` (arg parsing, file/stdin reading, settings lookup, text and JSON output, exit codes); add `hiss-check` to `package.json` `bin` and extend `test/manifest.test.js`; rerun the tests from 3.1 until green.
- [x] 3.3 Add `test/conventions/changelog.test.js` first for the changelog structure rules in `design.md` §3 (valid file, `# Changelog` title, Unreleased, semver + real ISO date headings, newest-first order, duplicate versions, the six allowed types, empty/duplicate type sections, bullets with continuation lines, link definitions, intro text) and assert that the repository's own `CHANGELOG.md` validates; implement `lib/conventions/changelog.js` and the `changelog` command, rerun until green.

## 4. Managed git `commit-msg` hook

- [x] 4.1 Add `test/conventions/hooks.test.js` first with real temporary git repositories: a fresh repo gets an executable managed hook (`hiss-work…` marker, Node/entry/settings paths); a managed hook with stale content is updated; a foreign `commit-msg` hook is never modified (`foreign`); a non-git directory returns `not-git`; removal deletes only a managed hook; `core.hooksPath` is honored; the installed hook rejects `update stuff` and accepts `feat: x` through `git commit` with a temporary settings file, and passes a non-conventional message when that file disables `conventionalCommits`. Run it and confirm it fails.
- [x] 4.2 Implement `lib/conventions/hooks.js` with `gitHooksDir`, `hookScript`, `installCommitMsgHook`, `removeCommitMsgHook` per `design.md` §4 and rerun the hook tests until green.

## 5. Settings page switches

- [x] 5.1 Update `test/client.test.js` first for the Extras group: heading copy in Chinese and English, two checkbox rows with `data-setting` `conventionalCommits` and `keepAChangelog`, checked state from saved settings, saving the boolean through the settings route on change, disabled while pending, and the failure message path; run it and confirm it fails.
- [x] 5.2 Add the Extras group and dictionary entries (zh and en) to `lib/client.js` right after the initialization group using the existing row, switch and save helpers, and rerun `node --test test/client.test.js` until green.

## 6. Documentation

- [x] 6.1 Add the README section for the add-on: the two default-on switches, what each rule says, the two skills and when they load, `hiss-check commit-msg`/`changelog`/`version` usage and exit codes, the managed hook lifecycle, and its boundaries (foreign hooks kept, non-git skipped, `core.hooksPath`, stale hooks pass while off).
- [x] 6.2 Add the 6.0.0 changelog entries under Added (both switches, rules, skills, validator, hook) and confirm the repository's own `CHANGELOG.md` still passes `hiss-check changelog`.

## 7. Integration verification

- [x] 7.1 Run the full package suite (`node --test-isolation=none --test` from `dsh-hiss-work`), `pnpm test`, `pnpm check:upstream` and `node scripts/smoke-profile.mjs`; fix failures and record the results.
- [x] 7.2 Re-compose the plugin in the running profile and verify live: Settings shows the two default-on switches and toggling one saves and updates behavior without restart, the prompt sections and `conventional-commits`/`keep-a-changelog` skills appear while enabled and disappear when disabled, `hiss-check commit-msg`/`changelog` run from the installed package, this repository gains the managed hook and a non-conventional commit is rejected while a conventional one passes.
- [x] 7.3 Restore the switches to their enabled defaults, archive this change with `hiss-cli archive add-commit-conventions`, confirm `hiss-cli validate --all --strict` and `pnpm check:upstream`, and commit with Conventional Commits.

## Workflow follow-up

- After review, keep the archived change and synced specs.
