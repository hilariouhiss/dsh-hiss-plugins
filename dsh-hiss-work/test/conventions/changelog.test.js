import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateChangelog } from "../../lib/conventions/changelog.js";

const TYPES = ["Added", "Changed", "Deprecated", "Removed", "Fixed", "Security"];

const VALID = [
	"# Changelog",
	"",
	"All notable changes to this project will be documented in this file.",
	"",
	"The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),",
	"and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).",
	"",
	"## [Unreleased]",
	"",
	"## [1.2.0] - 2026-01-02",
	"",
	"### Added",
	"",
	"- A first feature",
	"- A second feature",
	"  continued on an indented line",
	"",
	"### Fixed",
	"",
	"- A bug",
	"",
	"## [1.1.0] - 2025-12-31",
	"",
	"### Changed",
	"",
	"- Something changed",
	"",
	"[Unreleased]: https://example.com/compare/v1.2.0...HEAD",
	"[1.2.0]: https://example.com/releases/v1.2.0",
	"[1.1.0]: https://example.com/releases/v1.1.0",
	"",
].join("\n");

function validate(...lines) {
	return validateChangelog(lines.join("\n"));
}

function errorOf(...lines) {
	const result = validate(...lines);
	assert.equal(result.ok, false, "expected the changelog to be rejected");
	assert.ok(result.errors.length > 0, "a rejection carries at least one error");
	return result.errors[0];
}

test("a complete Keep a Changelog document validates", () => {
	assert.deepEqual(validateChangelog(VALID), { ok: true, errors: [] });
});

test("CRLF line endings and leading blank lines are accepted", () => {
	assert.deepEqual(validateChangelog(`\r\n\r\n${VALID.replace(/\n/gu, "\r\n")}`), { ok: true, errors: [] });
});

test("the first non-empty line must be the # Changelog title", () => {
	for (const lines of [[], ["", "  "], ["# Changelog!!", "", "## [1.0.0] - 2026-01-01", "", "### Added", "", "- x"], ["Intro first", "# Changelog"], ["## [Unreleased]"]]) {
		const error = errorOf(...lines);
		assert.equal(error.rule, "title", JSON.stringify(lines));
	}
});

test("an empty Unreleased section is allowed and must come first", () => {
	assert.deepEqual(validate("# Changelog", "", "## [Unreleased]"), { ok: true, errors: [] });
	const error = errorOf("# Changelog", "", "## [1.0.0] - 2026-01-01", "", "### Added", "", "- x", "", "## [Unreleased]");
	assert.equal(error.rule, "unreleased");
	assert.equal(error.line, 9);
	assert.match(error.message, /Unreleased/u);
});

test("Unreleased takes no date and no [YANKED]", () => {
	let error = errorOf("# Changelog", "", "## [Unreleased] - 2026-01-01");
	assert.equal(error.rule, "unreleased");
	assert.equal(error.line, 3);
	error = errorOf("# Changelog", "", "## [Unreleased] [YANKED]");
	assert.equal(error.rule, "unreleased");
	assert.equal(error.line, 3);
});

test("every released version requires a real ISO calendar date", () => {
	for (const heading of ["## [1.0.0]", "## [1.0.0] [YANKED]"]) {
		const error = errorOf("# Changelog", "", heading, "", "### Added", "", "- x");
		assert.equal(error.rule, "version-date", heading);
		assert.equal(error.line, 3, heading);
		assert.match(error.message, /requires a date/u, heading);
	}
	for (const date of ["2026-02-30", "2025-02-29", "2026-13-01", "2026-00-10", "2026-01-00", "2026-04-31"]) {
		const result = validate("# Changelog", "", `## [1.0.0] - ${date}`, "", "### Added", "", "- x");
		assert.equal(result.ok, false, date);
		assert.equal(result.errors[0].rule, "version-date", date);
		assert.equal(result.errors[0].line, 3, date);
		assert.match(result.errors[0].message, new RegExp(date, "u"));
	}
	for (const date of ["2024-02-29", "2026-01-31", "2026-12-31"]) {
		assert.deepEqual(validate("# Changelog", "", `## [1.0.0] - ${date}`, "", "### Added", "", "- x"), { ok: true, errors: [] }, date);
	}
});

test("malformed version headings are rejected at their line", () => {
	for (const heading of [
		"## [1.2] - 2026-01-01",
		"## [v1.2.3] - 2026-01-01",
		"## 1.2.3 - 2026-01-01",
		"## [1.2.3.4] - 2026-01-01",
		"## [1.2.3] - 2026/01/02",
		"## [1.2.3] - 2026-1-2",
		"## [1.2.3] - 2026-01-02 [YANKED] extra",
		"## [1.2.3] - 2026-01-02 extra",
		"## Miscellaneous",
	]) {
		const error = errorOf("# Changelog", "", heading, "", "### Added", "", "- x");
		assert.equal(error.rule, "version-heading", heading);
		assert.equal(error.line, 3, heading);
	}
});

test("prereleases and [YANKED] releases are accepted", () => {
	const result = validate(
		"# Changelog",
		"",
		"## [2.0.0] - 2026-03-01",
		"",
		"### Added",
		"",
		"- Stable release",
		"",
		"## [2.0.0-rc.1] - 2026-02-15 [YANKED]",
		"",
		"### Fixed",
		"",
		"- A prerelease fix",
	);
	assert.deepEqual(result, { ok: true, errors: [] });
});

test("released versions are ordered newest first under SemVer", () => {
	const ordered = [
		["1.10.0", "1.9.0"],
		["2.0.0", "2.0.0-rc.1"],
		["2.0.0-rc.1", "2.0.0-beta.2"],
		["1.0.0-beta.10", "1.0.0-beta.2"],
		["1.0.0-beta.2", "1.0.0-beta"],
		["1.0.0-beta", "1.0.0-alpha.1"],
	];
	for (const [newer, older] of ordered) {
		const result = validate(
			"# Changelog",
			"",
			`## [${newer}] - 2026-02-01`,
			"",
			"### Added",
			"",
			"- x",
			"",
			`## [${older}] - 2026-01-01`,
			"",
			"### Added",
			"",
			"- y",
		);
		assert.deepEqual(result, { ok: true, errors: [] }, `${newer} before ${older}`);
	}
	for (const [first, second] of [["1.9.0", "1.10.0"], ["2.0.0-rc.1", "2.0.0"], ["1.0.0-alpha.1", "1.0.0-beta"], ["1.0.0-beta.2", "1.0.0-beta.10"]]) {
		const error = errorOf(
			"# Changelog",
			"",
			`## [${first}] - 2026-01-01`,
			"",
			"### Added",
			"",
			"- x",
			"",
			`## [${second}] - 2026-02-01`,
			"",
			"### Added",
			"",
			"- y",
		);
		assert.equal(error.rule, "version-order", `${first} before ${second}`);
		assert.equal(error.line, 9, `${first} before ${second}`);
	}
});

test("versions and Unreleased never repeat", () => {
	const released = [
		"# Changelog",
		"",
		"## [1.0.0] - 2026-01-01",
		"",
		"### Added",
		"",
		"- x",
		"",
		"## [1.0.0] - 2026-01-02",
		"",
		"### Fixed",
		"",
		"- y",
	];
	let error = errorOf(...released);
	assert.equal(error.rule, "duplicate-version");
	assert.equal(error.line, 9);
	assert.match(error.message, /1\.0\.0/u);

	error = errorOf("# Changelog", "", "## [Unreleased]", "", "## [Unreleased]");
	assert.equal(error.rule, "duplicate-version");
	assert.equal(error.line, 5);
});

test("only the six change types are allowed as ### headings", () => {
	for (const type of TYPES) {
		assert.deepEqual(validate("# Changelog", "", "## [1.0.0] - 2026-01-01", "", `### ${type}`, "", "- x"), { ok: true, errors: [] }, type);
	}
	for (const heading of ["### Misc", "### added", "### Added extra", "### Fixed stuff", "###  Added"]) {
		const result = validate("# Changelog", "", "## [1.0.0] - 2026-01-01", "", heading, "", "- x");
		assert.equal(result.ok, false, heading);
		assert.equal(result.errors[0].rule, "section-type", heading);
		assert.equal(result.errors[0].line, 5, heading);
		assert.ok(result.errors[0].message.includes("Added, Changed, Deprecated, Removed, Fixed, Security"), heading);
	}
	const misc = validate("# Changelog", "", "## [1.0.0] - 2026-01-01", "", "### Misc", "", "- x");
	assert.match(misc.errors[0].message, /Misc/u);
});

test("a change type section cannot repeat within one version", () => {
	const error = errorOf(
		"# Changelog",
		"",
		"## [1.0.0] - 2026-01-01",
		"",
		"### Added",
		"",
		"- x",
		"",
		"### Fixed",
		"",
		"- y",
		"",
		"### Added",
		"",
		"- z",
	);
	assert.equal(error.rule, "duplicate-section");
	assert.equal(error.line, 13);
	assert.match(error.message, /Added/u);
});

test("the same change type may appear in different versions", () => {
	const result = validate(
		"# Changelog",
		"",
		"## [1.1.0] - 2026-02-01",
		"",
		"### Added",
		"",
		"- x",
		"",
		"## [1.0.0] - 2026-01-01",
		"",
		"### Added",
		"",
		"- y",
	);
	assert.deepEqual(result, { ok: true, errors: [] });
});

test("each type section needs at least one bullet with text", () => {
	for (const lines of [
		["### Added"],
		["### Fixed", "", "### Removed", "", "- x"],
		["### Security", "", "### Added", "", "- x"],
	]) {
		const result = validate("# Changelog", "", "## [1.0.0] - 2026-01-01", "", ...lines);
		assert.equal(result.ok, false, JSON.stringify(lines));
		const error = result.errors.find((item) => item.rule === "empty-section");
		assert.ok(error, JSON.stringify(result.errors));
		assert.equal(error.line, 5, JSON.stringify(lines));
		assert.match(error.message, /bullet/u);
	}
});

test("released versions need at least one type section, Unreleased does not", () => {
	let error = errorOf("# Changelog", "", "## [1.0.0] - 2026-01-01");
	assert.equal(error.rule, "empty-version");
	assert.equal(error.line, 3);
	assert.match(error.message, /section/u);

	error = errorOf(
		"# Changelog",
		"",
		"## [2.0.0] - 2026-02-01",
		"",
		"## [1.0.0] - 2026-01-01",
		"",
		"### Added",
		"",
		"- x",
	);
	assert.equal(error.rule, "empty-version");
	assert.equal(error.line, 3);
	assert.deepEqual(validate("# Changelog", "", "## [Unreleased]", "", "## [1.0.0] - 2026-01-01", "", "### Added", "", "- x"), { ok: true, errors: [] });
});

test("bullets allow indented continuation lines and blank lines between them", () => {
	const result = validate(
		"# Changelog",
		"",
		"## [1.0.0] - 2026-01-01",
		"",
		"### Added",
		"",
		"- first bullet",
		"  continuation in two spaces",
		"    deeper continuation",
		"\ttab continuation",
		"",
		"- second bullet",
		"",
		"- **BREAKING** third bullet",
	);
	assert.deepEqual(result, { ok: true, errors: [] });
});

test("non-bullet content inside a type section is an error at its line", () => {
	for (const content of ["Just a paragraph.", "more text after a bullet", "- ", "-"]) {
		const result = validate(
			"# Changelog",
			"",
			"## [1.0.0] - 2026-01-01",
			"",
			"### Added",
			"",
			"- a real bullet",
			"",
			content,
		);
		assert.equal(result.ok, false, content);
		const error = result.errors.find((item) => item.line === 9);
		assert.ok(error, `${content}: ${JSON.stringify(result.errors)}`);
		assert.equal(error.rule, "section-content", content);
	}
});

test("a continuation line before the first bullet is rejected", () => {
	const result = validate("# Changelog", "", "## [1.0.0] - 2026-01-01", "", "### Added", "", "  indented before any bullet", "", "- later bullet");
	assert.equal(result.ok, false);
	assert.equal(result.errors[0].rule, "section-content");
	assert.equal(result.errors[0].line, 7);
});

test("### headings before any version heading are errors", () => {
	const error = errorOf("# Changelog", "", "### Added", "", "- x", "", "## [1.0.0] - 2026-01-01", "", "### Added", "", "- y");
	assert.equal(error.rule, "section-before-version");
	assert.equal(error.line, 3);
});

test("text directly inside a version but outside a type section is an error", () => {
	const error = errorOf("# Changelog", "", "## [1.0.0] - 2026-01-01", "", "Some unfiled note.", "", "### Added", "", "- x");
	assert.equal(error.rule, "unexpected-content");
	assert.equal(error.line, 5);
});

test("link reference definitions at the end are allowed, nothing may follow them", () => {
	const trailingHeading = validate(
		"# Changelog",
		"",
		"## [1.0.0] - 2026-01-01",
		"",
		"### Added",
		"",
		"- x",
		"",
		"[1.0.0]: https://example.com/releases/v1.0.0",
		"",
		"## [0.9.0] - 2025-12-01",
		"",
		"### Added",
		"",
		"- y",
	);
	assert.equal(trailingHeading.ok, false);
	assert.equal(trailingHeading.errors[0].rule, "link-order");
	assert.equal(trailingHeading.errors[0].line, 11);

	const trailingText = errorOf(
		"# Changelog",
		"",
		"## [1.0.0] - 2026-01-01",
		"",
		"### Added",
		"",
		"- x",
		"",
		"[1.0.0]: https://example.com/releases/v1.0.0",
		"stray text",
	);
	assert.equal(trailingText.rule, "link-order");
	assert.equal(trailingText.line, 10);
});

test("link definitions without bullets do not rescue an empty section", () => {
	const error = errorOf("# Changelog", "", "## [1.0.0] - 2026-01-01", "", "### Added", "", "[1.0.0]: https://example.com");
	assert.equal(error.rule, "empty-section");
	assert.equal(error.line, 5);
});

test("the repository's own CHANGELOG.md validates", () => {
	const text = readFileSync(new URL("../../CHANGELOG.md", import.meta.url), "utf8");
	const result = validateChangelog(text);
	assert.deepEqual(result, { ok: true, errors: [] });
});
