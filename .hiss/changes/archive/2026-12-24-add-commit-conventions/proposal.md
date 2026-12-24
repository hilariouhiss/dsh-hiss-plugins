# Proposal

## Why

The plugin already injects repository rules and workflow skills, but nothing in it teaches or enforces how commits are written or how a project's change history is kept. Users who want Conventional Commits 1.0.0 messages and a Keep a Changelog 1.1.0 `CHANGELOG.md` currently repeat those rules by hand in every project. Add them as an opt-out add-on: two switches in Settings, always-on rules and skills while enabled, a deterministic validator, and a managed git `commit-msg` hook that blocks non-conforming commits.

## What Changes

- Add two boolean settings, `conventionalCommits` and `keepAChangelog`, both **enabled by default** when absent or invalid, saved in `~/.dsh/hiss-work.json` and validated as booleans by the settings route.
- Add an “附加功能 / Extras” group to the plugin's Settings section with two checkbox switches; toggling them changes the live behavior without a restart.
- While enabled, inject two prompt sections: `hiss-work:conventional-commits` (commit messages follow Conventional Commits 1.0.0) and `hiss-work:keep-a-changelog` (maintain `CHANGELOG.md` per Keep a Changelog 1.1.0); a disabled section contributes no text.
- While enabled, register two plugin-authored model-invocable skills, `conventional-commits` and `keep-a-changelog`, and unregister them when switched off. No slash commands are added.
- Ship a deterministic validator `hiss-check` (`bin/hiss-check.js` + `lib/conventions/`): `hiss-check commit-msg <file>` validates a commit message, `hiss-check changelog [path]` validates a changelog; Node built-ins only, no network, `--json` answers, exit 0/1.
- Install a managed git `commit-msg` hook in the git project of each open session while `conventionalCommits` is enabled (at activation, on new agents, and when switched on), using the repository's real hooks path. The hook runs the validator, blocks non-conforming commits, passes every commit when the setting is off, never overwrites a foreign hook, and is removed when the setting is switched off.
- Update the plugin README, CHANGELOG and tests.

## Capabilities

### New Capabilities

- `commit-conventions`: the commit-message and changelog conventions add-on — its prompt rules, skills, validator CLI, managed git hook lifecycle, and how the two settings gate them.

### Modified Capabilities

- `plugin-settings`: the Settings section gains the two switches and the settings document gains two boolean keys with enabled defaults and strict validation.
- `plugin-features`: the single row additionally registers the two convention prompt sections, the two conditional skills and the managed hook installer.
- `plugin-skill-pack`: the two conditional convention skills are plugin-authored model-invocable skills bound to their toggles.

## Impact

- New `lib/conventions/**`, `bin/hiss-check.js`, `test/conventions/**`; `package.json` `bin` gains `hiss-check`.
- `lib/index.js` mounts the conventions feature; `lib/setup/settings.js` and `lib/setup/actions.js` gain the two keys; `lib/setup/index.js` notifies in-process listeners after a settings save.
- `lib/client.js` and `locale/{zh,en}.json` gain the Extras group and its copy; `test/client.test.js`, `test/setup/*`, `test/index.test.js`, `test/skills.test.js` and new convention tests.
- Repositories opened in sessions gain a managed `.git/hooks/commit-msg` file while the option is on; foreign hooks, non-git directories and `core.hooksPath` set-ups are handled without overwriting user files.
- READMEs and `CHANGELOG.md`.
