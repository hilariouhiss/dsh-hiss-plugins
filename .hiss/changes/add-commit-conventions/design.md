# Design

## Context

See `proposal.md` for motivation and the delta specs for required behavior. The plugin already mounts features from `lib/index.js` through `ctx.inject`, stores settings in `~/.dsh/hiss-work.json` (`lib/setup/settings.js`), validates writes in `lib/setup/actions.js`, renders the Settings section in `lib/client.js`, and reads settings live for prompt text (initialization guidance). The two specifications live at <https://www.conventionalcommits.org/en/v1.0.0/> and <https://keepachangelog.com/en/1.1.0/>; their content is restated as first-party rule text and skill content.

## Goals / Non-Goals

**Goals:**

- Two independent, default-on switches that change rules, skills and hooks live.
- A deterministic validator with a tiny CLI and stable exit codes, usable by the hook and by the model.
- A managed git hook that never destroys user files and becomes a no-op while its switch is off.

**Non-Goals:**

- No new slash commands, no config file for types or changelog sections, no enforcement of changelog updates by git hooks.
- No validation of project-specific types beyond the documented set; no auto-fixing of messages or changelogs.

## Decisions

### 1. Settings keys, defaults and live sync

`lib/setup/settings.js` adds `conventionalCommits` and `keepAChangelog` to `SETTING_KEYS`, to `emptySettings()` (both `true`) and to `normalizeSettings` (`typeof value === "boolean" ? value : true`). `lib/setup/actions.js` accepts only booleans for either key (`invalid-value` otherwise; storage untouched). The settings route's write wrapper in `lib/setup/index.js` calls `notifySettingsChange(next)` after a successful write.

`settings.js` exports `onSettingsChange(listener)` (returns an unsubscribe) and `notifySettingsChange(settings)`; listeners run synchronously, and a throwing listener is swallowed so a save never fails because of a subscriber. The conventions feature subscribes on mount and unsubscribes on dispose.

### 2. One module mounts all convention behavior

`lib/conventions/index.js` exports `mountConventions(ctx, options = {})`; `options.settingsPath` defaults to `settingsPath(homedir())`. `lib/index.js` calls it after the other feature mounts.

- **Prompt sections**: `hiss-work:conventional-commits` and `hiss-work:keep-a-changelog` (orders 10 and 11, `interpolate: false`). Their `text` callback reads `readSettingsSync(settingsPath)` on every assembly and returns the rule constant when its switch is true, otherwise an empty string. Rule constants live in `lib/conventions/rules.js`.
- **Skills**: `lib/conventions/skills.js` builds the two `SkillRegistration` objects (`name`, `description`, `content`, `invocation: { modelInvocable: true, userInvocable: false }`, `source: "plugin"`). Inside `ctx.inject(["skills"], …)` the module keeps per-skill disposers from `skills.register(...)`: on every sync it registers an enabled skill that is not registered and calls the disposer of a disabled one. Sync runs on mount, on `onSettingsChange`, and on each `agent/created` (so a new catalog is current even if a notification was missed).
- **Hooks**: inside `ctx.inject(["agents"], …)` it adds an `agent/created` listener and also walks `agents.list()` at mount, mirroring the project-skill migration. For each agent's `session.header.cwd` it calls the hook module while `conventionalCommits` is true and removes the managed hook while false. All failures are logged as `dsh-hiss-work: …` warnings and never propagate. Disposal unsubscribes listeners and unregisters skills.

### 3. Validator surface: `hiss-check`

`bin/hiss-check.js` calls `lib/conventions/check-cli.js`; parsing and rules live in `lib/conventions/commit.js` and `lib/conventions/changelog.js` as pure functions returning `{ ok, errors }` (no process access), so they are testable directly. `package.json` `bin` becomes `{ "hiss-cli": "./bin/hiss-cli.js", "hiss-check": "./bin/hiss-check.js" }`.

Commands:

- `hiss-check commit-msg <file>` — validates the message file; `--settings <path>` overrides the settings document (default `settingsPath(homedir())`); `--json` prints `{ ok, command, skipped?, errors: [{ line?, rule, message }] }`.
- `hiss-check changelog [path]` — validates `CHANGELOG.md` (default `./CHANGELOG.md`); `--json` the same shape.
- `hiss-check version` prints the package version; `--help` prints usage; unknown commands print usage and exit 2. Validation failure exits 1, success 0.

Commit-message rules: strip lines starting with `#`; the first non-empty line is the header. Auto-generated headers pass untouched: `Merge `, `Revert "`, `fixup! `, `squash! `, `amend! `. Otherwise the header must match `^([A-Za-z][A-Za-z0-9-]*)(?:\(([^()\s]+)\))?(!)?: (\S.*)$`; the type must be lowercase and one of `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`; scope optional without whitespace; description non-empty. When more non-empty content follows, the line directly after the header must be blank. Any line after the header that begins with `breaking change`/`breaking-change` case-insensitively must be the exact uppercase token `BREAKING CHANGE:` or `BREAKING-CHANGE:` followed by text. When the effective `conventionalCommits` setting is false the command exits 0 without validating (`skipped: true`).

Changelog rules: first non-empty line `# Changelog`; version headings match `^## \[(Unreleased|\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\](?: - (\d{4}-\d{2}-\d{2}))?( \[YANKED\])?$`; `Unreleased` takes no date and comes first; released versions take a real calendar date, appear newest first under SemVer comparison and never repeat; `### ` headings are exactly `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`, never repeat inside one version and contain at least one `- ` bullet with text (indented continuation lines allowed; other non-blank lines inside a type section are errors); a released version has at least one type section, an empty `Unreleased` is allowed; link reference definitions (`[label]: url`) and intro text before the first version heading are allowed.

### 4. Managed git hook

`lib/conventions/hooks.js`:

- `gitHooksDir(cwd)` walks up for a `.git` entry, then runs `git rev-parse --path-format=absolute --git-path hooks` in that root (no shell) and returns the trimmed absolute directory; without a `.git` ancestor it returns `undefined` (not a git workspace). Errors fall back to `<root>/.git/hooks`.
- `hookScript({ nodePath, entryPath, settingsPath })` is a POSIX `sh` script (LF, executable 0o755):
  `#!/bin/sh`, the marker line `# dsh-hiss-work managed commit-msg hook`, `export ELECTRON_RUN_AS_NODE=1` (so the Desktop Electron executable behaves as Node; harmless for plain Node), then `exec "<node>" "<entry>" commit-msg "$1" --settings "<settings>"`. Paths use forward slashes and double-quote escaping.
- `installCommitMsgHook(cwd, options)` returns `{ status, path? }`: `not-git`, `foreign` when the file exists without the marker (never modified), `installed` (created), `updated` (managed file whose bytes differ), `unchanged`, or `failed`. `removeCommitMsgHook(cwd)` deletes only a file carrying the marker (`removed`, `absent`, `foreign`, `not-git`, `failed`). `nodePath` defaults to `process.execPath`, `entryPath` to the package's `bin/hiss-check.js`, and `settingsPath` to the plugin settings path; tests override them.

### 5. Client settings UI

`lib/client.js` adds an Extras group right after the initialization group: heading `extrasHeading` (zh “附加功能”, en “Extras”), two rows with `data-setting` `conventionalCommits` and `keepAChangelog`, each a `<label>` wrapping a checkbox and the dictionary label (`Conventional Commits`, `Keep a Changelog`). The checkbox is `checked` from the saved boolean, `disabled` while `busy` holds its key, and `onChange` reuses the existing `toggle(key, label, checked)` flow so a failure shows the existing error text and the control reflects the saved value. No new styles beyond the existing row/switch styles are introduced.

### 6. Documentation and tests

README gains a “附加功能：提交规范与变更历史” section covering the two switches, the rules and skills, `hiss-check` commands and exit codes, the hook lifecycle and its boundaries (foreign hooks, non-git, core.hooksPath). CHANGELOG lists the add-on under 6.0.0 Added. Tests: settings defaults/validation/notification, conventions sections and skill registration toggling with a fake ctx, validator unit cases for every rule, hook install/update/foreign/remove plus a real `git init` + `git commit` round trip using a temp settings file, client render/save cases, manifest bin assertion, and this repository's own `CHANGELOG.md` passing `hiss-check changelog`.

## Risks / Trade-offs

- [Automatic hook installation writes into `.git/hooks` of open projects by default] → the user chose default-on hooks; only a marker-bearing managed file is ever written, foreign hooks are preserved, the hook passes while the switch is off, and switching off removes it from open sessions.
- [Electron executable is not a plain Node binary] → the hook exports `ELECTRON_RUN_AS_NODE=1`; a unit test executes the installed hook with `git commit`.
- [A developer's real home settings could leak into hook tests] → the hook bakes the settings path at install time and tests install with a temporary `settingsPath`.
- [Strict type whitelist may reject a team's custom type] → the whitelist is the documented common set; validation is deterministic and its error names the allowed types.
- [Changelog validator might reject valid hand-written variants] → rules mirror Keep a Changelog 1.1.0 (Unreleased, six types, ISO dates, newest first); the repository's own file is part of the test suite.
