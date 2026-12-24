/**
 * The two plugin-authored model-invocable skills for the commit-convention
 * add-on. They restate Conventional Commits 1.0.0 and Keep a Changelog 1.1.0 as
 * first-party instructions and are registered only while their settings switch
 * is enabled.
 *
 * @module dsh-hiss-work/conventions/skills
 */

/** Registered name of the Conventional Commits skill. */
export const CONVENTIONAL_COMMITS_SKILL = "conventional-commits";

/** Registered name of the Keep a Changelog skill. */
export const KEEP_A_CHANGELOG_SKILL = "keep-a-changelog";

/** Model-only invocation shared by both skills: no host slash command exists. */
const MODEL_ONLY = { modelInvocable: true, userInvocable: false };

const CONVENTIONAL_COMMITS_CONTENT = [
	"# Conventional Commits",
	"",
	"Use this skill when writing, reviewing, amending or fixing git commit messages, choosing a commit type or scope, or recording a breaking change.",
	"",
	"## Format",
	"",
	"Git commit messages follow Conventional Commits 1.0.0. The header is:",
	"",
	"    <type>[optional scope][!]: <description>",
	"",
	"- `type` is one lowercase word from `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.",
	"- Use `feat` for a feature and `fix` for a bug fix.",
	"- An optional scope goes in parentheses after the type with no whitespace, for example `fix(parser): handle empty input`.",
	"- The non-empty description follows the colon and one space and says what changed, for example `feat(parser): add array support`.",
	"- An optional body follows the header after a blank line; footers follow after another blank line.",
	"- Mark a breaking change with `!` before the colon (`feat!: drop the legacy flag`) or with a `BREAKING CHANGE: <description>` footer; `BREAKING-CHANGE:` is the same token.",
	"- Git-generated headers pass unchanged: `Merge `, `Revert \"`, `fixup! `, `squash! ` and `amend! `.",
	"- Comment lines starting with `#` are ignored by the validator.",
	"",
	"## Validate the message",
	"",
	"    hiss-check commit-msg <file>",
	"",
	"The command reads the message file and exits 0 when the message conforms, 1 when it does not (each error names its line), and 2 on usage errors. Add `--json` for a machine-readable `{ ok, command, errors }` answer, and `--settings <path>` to validate against another settings document.",
	"",
	"## Managed hook",
	"",
	"While the `conventionalCommits` switch is on, the plugin installs a managed git `commit-msg` hook in the effective hooks directory of each open session's repository. The hook runs `hiss-check commit-msg` on the message file and makes git abort a non-conforming commit. A hook file without the plugin marker is never overwritten or removed, and directories outside git are skipped silently.",
	"",
	"## Switch",
	"",
	"`conventionalCommits` is on by default. While off, this rule and skill are inactive and the plugin removes its managed hook from open sessions; a managed hook left in any other repository passes every commit because the validator reads the saved setting. Changes take effect without restarting DSH.",
].join("\n");

const KEEP_A_CHANGELOG_CONTENT = [
	"# Keep a Changelog",
	"",
	"Use this skill when updating `CHANGELOG.md`, recording a user-visible change, or preparing a release and choosing the next version section.",
	"",
	"## Format",
	"",
	"The project keeps `CHANGELOG.md` following Keep a Changelog 1.1.0.",
	"",
	"- Start the file with the title `# Changelog`.",
	"- Keep an `Unreleased` section at the top: `## [Unreleased]`. It takes no date and may be empty.",
	"- List released versions newest first under `## [<version>] - YYYY-MM-DD`: a semantic version such as `1.2.0` (prereleases like `2.0.0-rc.1` are allowed), a real ISO calendar date, and an optional ` [YANKED]` marker.",
	"- Group entries under exactly these headings: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`. A type appears at most once per version and must contain at least one `- ` bullet.",
	"- Write for people: one bullet per notable user-visible change, not a raw commit log. Indented continuation lines are allowed; other prose inside a type section is not.",
	"- Every released version needs at least one type section. Record every notable user-visible change under `Unreleased` as it lands, and never repeat a version.",
	"- Intro text before the first version heading and link reference definitions at the end are allowed.",
	"",
	"## Validate the changelog",
	"",
	"    hiss-check changelog [path]",
	"",
	"The path defaults to `./CHANGELOG.md`. The command exits 0 for a conforming file, 1 for violations (each error names its line), and 2 on usage errors. Add `--json` for a machine-readable `{ ok, command, errors }` answer.",
	"",
	"## Hook and switch",
	"",
	"Only commit messages are enforced by the managed `commit-msg` hook; it never requires or validates a changelog update. `keepAChangelog` is on by default and gates this rule and skill only. While off, both are inactive; changes take effect without restarting DSH.",
].join("\n");

/**
 * Build the Conventional Commits skill registration.
 * @returns {{ name: string, description: string, content: string, invocation: { modelInvocable: boolean, userInvocable: boolean }, source: "plugin" }} the registration.
 */
export function conventionalCommitsSkill() {
	return {
		name: CONVENTIONAL_COMMITS_SKILL,
		description: "Use when writing, reviewing or fixing git commit messages, choosing a commit type or scope, or marking a breaking change under Conventional Commits 1.0.0",
		content: CONVENTIONAL_COMMITS_CONTENT,
		invocation: { ...MODEL_ONLY },
		source: "plugin",
	};
}

/**
 * Build the Keep a Changelog skill registration.
 * @returns {{ name: string, description: string, content: string, invocation: { modelInvocable: boolean, userInvocable: boolean }, source: "plugin" }} the registration.
 */
export function keepAChangelogSkill() {
	return {
		name: KEEP_A_CHANGELOG_SKILL,
		description: "Use when updating CHANGELOG.md or preparing a release: recording user-visible changes under Unreleased, choosing a change type, or cutting a dated version under Keep a Changelog 1.1.0",
		content: KEEP_A_CHANGELOG_CONTENT,
		invocation: { ...MODEL_ONLY },
		source: "plugin",
	};
}
