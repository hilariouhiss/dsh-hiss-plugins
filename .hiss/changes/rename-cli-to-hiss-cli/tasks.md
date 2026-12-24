# Tasks

## 1. Migrate the repository tree

- [x] 1.1 With this change's artifacts in place, run `git mv openspec .hiss`, rename every `.openspec.yaml` under `.hiss/changes/` to `.hiss.yaml` (active and archived), and verify `find .hiss -name '.openspec.yaml'` is empty and `git status` shows the tree moved as renames.
- [x] 1.2 Move the OpenSpec config reference in `AGENTS.md` to `.hiss/config.yaml` and confirm the new change directory sits under `.hiss/changes/rename-cli-to-hiss-cli/`.

## 2. Rename the CLI core, directory and init

- [x] 2.1 Update `test/openspec/` (moved to `test/hiss-cli/`) first for the `hiss-cli` usage and unknown-command text, `no_hiss_root`, nearest `.hiss/` root resolution, `.hiss/` layout with `.hiss.yaml`, `.hiss/config.yaml` reading, and the new `init` contract (creates `.hiss/config.yaml`, `specs/`, `changes/`, `changes/archive/` and `.hiss/.gitignore` containing `*`; leaves project root `.gitignore` untouched; already-initialized root writes nothing); run the suite and confirm it fails.
- [x] 2.2 Move `bin/openspec.js` to `bin/hiss-cli.js` and `lib/openspec/` to `lib/hiss-cli/`, rename `OpenspecError`/`no_openspec_root` to `HissCliError`/`no_hiss_root`, update `package.json` `bin` to `hiss-cli`, and update every CLI string, path, error message and module doc for `.hiss/`, `.hiss.yaml` and `hiss-cli`; rerun `node --test test/hiss-cli` until green.
- [x] 2.3 Implement the `.hiss/.gitignore` write in `lib/hiss-cli/write.js` (create on first init only, never overwrite, never touch the root `.gitignore`) and rerun the init tests until green.
- [x] 2.4 Move `lib/workflow/openspec-cli.js` to `lib/workflow/hiss-cli.js` with `bundledHissCli()` and `hissCliCommand(args)` pointing at `bin/hiss-cli.js`; update `test/workflow/openspec-cli.test.js` first and rerun it until green.

## 3. Rename host integration

- [x] 3.1 Update `test/workflow/{index,control,policy}.test.js`, `test/setup/{plan,index}.test.js`, `test/client.test.js`, `test/workflow/project-skills.test.js` and `test/index.test.js` first for the `/hiss` command (no `/openspec`), prompt source kind `hiss`, `hiss-cli` command examples and `.hiss/` paths in policy/guidance text, the `hiss` init plan key with `.hiss` artifact, and the project-skill shield list matching `hiss`/`hiss-*`; run them and confirm they fail.
- [x] 3.2 In `lib/workflow/index.js` register the command as `hiss`, carry the `hiss-cli` prefix and use the `hiss` message source; in `lib/workflow/policy.js` rewrite tool-name references (`hiss-cli init`, `hiss-cli context --json`, `/hiss`, bundled `hiss-cli` command) keeping the OpenSpec method name; in `lib/client.js` replace `openspec` with `hiss` in `ECHOED_COMMANDS` and `COMMAND_PROMPT_SOURCES`; rerun the tests from 3.1 until green.
- [x] 3.3 In `lib/setup/plan.js` key the planned run `hiss`, check for `.hiss/`, and advertise `hiss-cli init`; in `lib/workflow/project-skills.js` classify the current runtime skill names (`hiss-workflow`, Superpowers names, `hiss` and `hiss-*`) and drop the legacy `openspec` pattern; reread `lib/workflow/migration.js` and replace tool-name `openspec` command/path references with `hiss-cli`/`.hiss/`; rerun the setup, client and workflow tests until green.

## 4. Rename derived skills, lock and sync

- [x] 4.1 Update `test/skills.test.js` first for the new skill names (`hiss`, `hiss-explore`, `hiss-propose`, `hiss-new-change`, `hiss-continue-change`, `hiss-ff-change`, `hiss-update-change`, `hiss-apply-change`, `hiss-verify-change`, `hiss-sync-specs`, `hiss-archive-change`, `hiss-bulk-archive-change`, `hiss-onboard`), `hiss-cli` command examples and `.hiss/` paths, and confirmation that no derived skill or policy text mentions an `openspec` command, `openspec/` path or `openspec-*` skill; run it and confirm it fails.
- [x] 4.2 Rename `lib/skills/openspec*` directories to `lib/skills/hiss*`, then rewrite each OpenSpec-derived skill's frontmatter name, command examples to `hiss-cli`, paths to `.hiss/` and `.hiss.yaml`, cross-skill names to `hiss-*`, and tool-name prose; update other derived skills and `lib/workflow/skills.js` wrappers where they name the CLI; rerun `node --test test/skills.test.js` until green.
- [x] 4.3 Rename `lib/workflow/openspec-skills.js` to `lib/workflow/hiss-skills.js` with `HISS_SKILL_NAMES`, `bundledHissSkills(cliCommand)` and `lib/skills/<name>` paths, update its callers and skill-registration tests, and confirm the runtime note now states the `hiss-cli` prefix and `.hiss/` layout.
- [x] 4.4 Rewrite `upstream.lock.json` keys for the OpenSpec source to registered names (`hiss`, `hiss-*`) with recalculated `derived` hashes, update `scripts/sync-upstream.mjs` with the registered-name ↔ upstream-name mapping (check, refresh diff, `--accept`, `--notices`), regenerate `THIRD_PARTY_NOTICES.md`, and update `test/upstream-lock.test.js`; run `node scripts/sync-upstream.mjs --accept hiss hiss-explore hiss-propose hiss-new-change hiss-continue-change hiss-ff-change hiss-update-change hiss-apply-change hiss-verify-change hiss-sync-specs hiss-archive-change hiss-bulk-archive-change hiss-onboard` (or the script's own accept path) and confirm `node scripts/sync-upstream.mjs --check` passes.

## 5. Documentation and verification

- [x] 5.1 Rewrite `dsh-hiss-work/README.md` for `hiss-cli`, `.hiss/`, `.hiss.yaml`, `/hiss`, the `hiss-*` skills, the self-ignoring `.hiss/.gitignore`, the lock key mapping and the breaking change; update root `README.md`, `AGENTS.md` and add the `6.0.0` changelog entry lines for the CLI rename; confirm no stale `openspec` command, `openspec/` path or `openspec-*` skill name remains in user-facing docs except the method name and migration notes.
- [x] 5.2 Run the full package suite (`node --test-isolation=none --test` from `dsh-hiss-work`), `pnpm test`, `pnpm check:upstream` and `node scripts/smoke-profile.mjs`; fix failures and record the results.
- [x] 5.3 Re-compose the plugin in the running profile and verify live: the skill catalog lists `hiss`/`hiss-*` and no `openspec-*`, the prompt advertises the `hiss-cli` entry in `bin/hiss-cli.js`, `hiss-cli list --json` reads `.hiss/`, `POST /hiss-work/settings` is still mounted, Git Bash works, and CodeGraph plus configured Subagents still respond.
- [x] 5.4 Archive this change with the renamed `hiss-cli archive rename-cli-to-hiss-cli`, confirm `hiss-cli validate --all --strict` and `upstream.lock.json`'s check pass, then commit the rename, migration and archive as separate Conventional Commits.

## Workflow follow-up

- After review, keep the archived change and the synced main specs; no further migration is needed for this repository.
