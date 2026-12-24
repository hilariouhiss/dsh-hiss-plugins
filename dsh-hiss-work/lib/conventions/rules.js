/**
 * First-party prompt text for the opt-out commit-convention add-on. Each rule
 * is wrapped by its own system-prompt section in `lib/conventions/index.js`, so
 * switching a setting off makes that section contribute no text.
 *
 * @module dsh-hiss-work/conventions/rules
 */

/** Stable section name for the Conventional Commits rule. */
export const CONVENTIONAL_COMMITS_SECTION = "hiss-work:conventional-commits";

/** Stable section name for the Keep a Changelog rule. */
export const KEEP_A_CHANGELOG_SECTION = "hiss-work:keep-a-changelog";

/** Rule text: git commit messages follow Conventional Commits 1.0.0. */
export const CONVENTIONAL_COMMITS_RULE = [
	"Git commit messages follow Conventional Commits 1.0.0. Write the header as `<type>[optional scope][!]: <description>`, for example `feat(parser): add array support` or `fix!: drop the legacy flag`. Use a lowercase type from `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`: `feat` for features and `fix` for fixes. Put an optional scope in parentheses with no spaces, and write a non-empty description after the colon and space.",
	"An optional body follows the header after a blank line; footers follow the body after another blank line. Mark breaking changes with `!` before the colon in the header or with a `BREAKING CHANGE:` footer (or `BREAKING-CHANGE:`) that describes the break. Git-generated headers such as `Merge ...`, `Revert \"...\"`, `fixup! ...`, `squash! ...` and `amend! ...` are left as they are.",
	"The managed `commit-msg` hook checks messages with `hiss-check commit-msg`. Load the `conventional-commits` skill before writing, reviewing or fixing commit messages.",
].join("\n");

/** Rule text: the project keeps `CHANGELOG.md` per Keep a Changelog 1.1.0. */
export const KEEP_A_CHANGELOG_RULE = [
	"The project keeps `CHANGELOG.md` following Keep a Changelog 1.1.0. Keep an `Unreleased` section at the top for changes not yet released. Group human-readable entries under `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed` and `Security`; each entry is one bullet describing what changed for a person using the project.",
	"Release each version under a heading `## [<version>] - YYYY-MM-DD` with a real ISO date, newest version first, and add an entry for every notable user-visible change. Do not turn the changelog into a raw commit log. Run `hiss-check changelog` to validate the structure; the managed `commit-msg` hook checks commit messages only and never requires a changelog update.",
	"Load the `keep-a-changelog` skill when updating `CHANGELOG.md` or preparing a release.",
].join("\n");
