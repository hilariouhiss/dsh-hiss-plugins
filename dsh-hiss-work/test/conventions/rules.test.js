import test from "node:test";
import assert from "node:assert/strict";
import {
	CONVENTIONAL_COMMITS_RULE,
	CONVENTIONAL_COMMITS_SECTION,
	KEEP_A_CHANGELOG_RULE,
	KEEP_A_CHANGELOG_SECTION,
} from "../../lib/conventions/rules.js";

test("the convention prompt sections keep their stable names", () => {
	assert.equal(CONVENTIONAL_COMMITS_SECTION, "hiss-work:conventional-commits");
	assert.equal(KEEP_A_CHANGELOG_SECTION, "hiss-work:keep-a-changelog");
});

test("the Conventional Commits rule states the header, feat/fix, body and breaking-change facts", () => {
	assert.match(CONVENTIONAL_COMMITS_RULE, /Conventional Commits 1\.0\.0/);
	assert.ok(CONVENTIONAL_COMMITS_RULE.includes("<type>[optional scope][!]: <description>"));
	assert.match(CONVENTIONAL_COMMITS_RULE, /`feat`[^\n]*features?/i);
	assert.match(CONVENTIONAL_COMMITS_RULE, /`fix`[^\n]*fix(?:es)?/i);
	assert.match(CONVENTIONAL_COMMITS_RULE, /optional body[^\n]*blank line/i);
	assert.match(CONVENTIONAL_COMMITS_RULE, /breaking change[^\n]*`!`[^\n]*`BREAKING CHANGE:`/i);
	assert.ok(CONVENTIONAL_COMMITS_RULE.includes("BREAKING CHANGE:"));
	assert.match(CONVENTIONAL_COMMITS_RULE, /`conventional-commits` skill/);
	for (const type of ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"]) {
		assert.ok(CONVENTIONAL_COMMITS_RULE.includes("`" + type + "`"), `the rule names the ${type} type`);
	}
	assert.equal(CONVENTIONAL_COMMITS_RULE.trim(), CONVENTIONAL_COMMITS_RULE);
});

test("the Keep a Changelog rule states CHANGELOG.md, Unreleased, the six types, ISO dates and newest-first order", () => {
	assert.match(KEEP_A_CHANGELOG_RULE, /Keep a Changelog 1\.1\.0/);
	assert.ok(KEEP_A_CHANGELOG_RULE.includes("`CHANGELOG.md`"));
	assert.match(KEEP_A_CHANGELOG_RULE, /`Unreleased` section at the top/);
	for (const type of ["Added", "Changed", "Deprecated", "Removed", "Fixed", "Security"]) {
		assert.ok(KEEP_A_CHANGELOG_RULE.includes("`" + type + "`"), `the rule names the ${type} type`);
	}
	assert.match(KEEP_A_CHANGELOG_RULE, /ISO/);
	assert.ok(KEEP_A_CHANGELOG_RULE.includes("YYYY-MM-DD"));
	assert.match(KEEP_A_CHANGELOG_RULE, /newest version first/i);
	assert.match(KEEP_A_CHANGELOG_RULE, /every notable user-visible change/i);
	assert.match(KEEP_A_CHANGELOG_RULE, /`keep-a-changelog` skill/);
	assert.match(KEEP_A_CHANGELOG_RULE, /hiss-check changelog/);
	assert.equal(KEEP_A_CHANGELOG_RULE.trim(), KEEP_A_CHANGELOG_RULE);
});
