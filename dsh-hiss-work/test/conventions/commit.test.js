import test from "node:test";
import assert from "node:assert/strict";
import { validateCommitMessage } from "../../lib/conventions/commit.js";

const ALLOWED = ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"];
const ALLOWED_TEXT = ALLOWED.join(", ");

function validate(...lines) {
	return validateCommitMessage(lines.join("\n"));
}

function errorOf(...lines) {
	const result = validate(...lines);
	assert.equal(result.ok, false, "expected the message to be rejected");
	assert.ok(result.errors.length > 0, "a rejection carries at least one error");
	return result.errors[0];
}

test("valid conventional headers pass for every allowed type", () => {
	for (const type of ALLOWED) {
		assert.deepEqual(validate(`${type}: do the thing`), { ok: true, errors: [] });
	}
});

test("scope, breaking marker and punctuation in the description are accepted", () => {
	for (const header of [
		"feat(parser): add arrays",
		"fix(core)!: drop old flag",
		"feat!: drop old flag",
		"refactor(a-b/c_d): tidy",
		"fix(api): handle 100% of: the cases!",
	]) {
		assert.deepEqual(validate(header), { ok: true, errors: [] }, header);
	}
});

test("body and uppercase breaking-change footers after a blank line pass", () => {
	const message = [
		"feat: add widgets",
		"",
		"Widgets are useful.",
		"",
		"More detail on a second paragraph.",
		"",
		"BREAKING CHANGE: the old widget flag is gone",
		"BREAKING-CHANGE: second spelling",
	];
	assert.deepEqual(validate(...message), { ok: true, errors: [] });
});

test("auto-generated headers pass untouched", () => {
	for (const header of [
		"Merge branch 'main'",
		"Merge pull request #42 from someone/topic",
		'Revert "feat: add widgets"',
		"fixup! feat: add widgets",
		"squash! fix: repair widgets",
		"amend! docs: update the guide",
	]) {
		assert.deepEqual(validate(header), { ok: true, errors: [] }, header);
	}
});

test("an auto-generated header is not checked for body layout or footers", () => {
	assert.deepEqual(validate("Merge branch 'main'", "not a footer", "breaking change: lower"), { ok: true, errors: [] });
});

test("empty and comment-only messages are rejected", () => {
	for (const message of ["", "\n\n", "# Please enter the commit message\n#\n"]) {
		const result = validateCommitMessage(message);
		assert.equal(result.ok, false);
		assert.equal(result.errors[0].rule, "empty");
	}
});

test("malformed headers name the line and the expected shape", () => {
	for (const header of ["update stuff", "feat add arrays", "feat: ", "feat:", "feat:no space", "feat(): x", "feat(scope with space): x", "feat(scope):", ": x"]) {
		const error = errorOf(header);
		assert.equal(error.rule, "header", header);
		assert.equal(error.line, 1, header);
		assert.ok(error.message.includes("<type>[(scope)][!]: <description>"), header);
		assert.ok(error.message.includes(ALLOWED_TEXT), `${header} error names the allowed types`);
	}
});

test("unknown and non-lowercase types are rejected with the allowed types", () => {
	for (const [header, type] of [["feet: x", "feet"], ["Feat: x", "Feat"], ["FIX(api): x", "FIX"], ["feature!: x", "feature"]]) {
		const error = errorOf(header);
		assert.equal(error.rule, "type", header);
		assert.equal(error.line, 1, header);
		assert.ok(error.message.includes(type), `${header} error names the offending type`);
		assert.ok(error.message.includes(ALLOWED_TEXT), `${header} error names the allowed types`);
	}
});

test("the header line is the first non-empty non-comment line and errors keep file line numbers", () => {
	const result = validate("# leading comment", "", "update stuff");
	assert.equal(result.ok, false);
	assert.equal(result.errors[0].line, 3);
	assert.equal(result.errors[0].rule, "header");

	const ok = validate("# leading comment", "", "feat: real header", "", "# trailing comment", "body text");
	assert.deepEqual(ok, { ok: true, errors: [] });
});

test("comment lines and git scissors lines are stripped before validation", () => {
	const message = [
		"# ------------------------ >8 ------------------------",
		"feat: keep the message",
		"",
		"# Please enter the commit message for your changes. Lines starting",
		"# with '#' will be ignored, and an empty message aborts the commit.",
		"# ------------------------ >8 ------------------------",
		"# Do not modify or remove the line above.",
		"diff --git a/file.txt b/file.txt",
	];
	assert.deepEqual(validate(...message), { ok: true, errors: [] });
});

test("a body without a blank line after the header is rejected at the body line", () => {
	let error = errorOf("feat: add widgets", "body right away");
	assert.equal(error.rule, "blank-line");
	assert.equal(error.line, 2);
	assert.match(error.message, /blank line/u);

	error = errorOf("feat: add widgets", "# a template comment does not count as the blank line", "body after the comment");
	assert.equal(error.rule, "blank-line");
	assert.equal(error.line, 3);
	assert.match(error.message, /blank line/u);
});

test("blank lines and trailing whitespace after the header are enough before a body", () => {
	assert.deepEqual(validate("feat: x", "", "body"), { ok: true, errors: [] });
	assert.deepEqual(validate("feat: x", "   ", "body"), { ok: true, errors: [] });
	assert.deepEqual(validate("feat: x", "", "", "body", ""), { ok: true, errors: [] });
	assert.deepEqual(validate("feat: x", "", "   "), { ok: true, errors: [] });
});

test("breaking-change lines must use the exact uppercase footer token with text", () => {
	for (const footer of [
		"breaking change: lower case token",
		"Breaking Change: title case token",
		"BREAKING CHANGES: plural",
		"breaking-change: lower hyphen",
		"Breaking-Change: title hyphen",
		"BREAKING CHANGE:",
		"BREAKING CHANGE: ",
		"BREAKING CHANGE:no space",
		"BREAKING-CHANGE: ",
	]) {
		const result = validate("feat: x", "", "Body line.", "", footer);
		assert.equal(result.ok, false, footer);
		const error = result.errors[0];
		assert.equal(error.rule, "breaking-change", footer);
		assert.equal(error.line, 5, footer);
		assert.ok(error.message.includes("BREAKING CHANGE: <text>"), footer);
		assert.ok(error.message.includes("BREAKING-CHANGE: <text>"), footer);
	}
});

test("a line that merely mentions a breaking change mid-sentence is ordinary body text", () => {
	const message = ["feat: x", "", "This is not a breaking change: it only mentions one."];
	assert.deepEqual(validate(...message), { ok: true, errors: [] });
});
