import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const BIN = fileURLToPath(new URL("../../bin/hiss-check.js", import.meta.url));
const PACKAGE = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const workdir = mkdtempSync(join(tmpdir(), "hiss-check-"));
const MISSING_SETTINGS = join(workdir, "does-not-exist", "hiss-work.json");

after(() => rmSync(workdir, { recursive: true, force: true }));

let fileCounter = 0;

function writeFile(name, content) {
	const target = join(workdir, `${String(++fileCounter)}-${name}`);
	writeFileSync(target, content);
	return target;
}

function writeSettings(value) {
	return writeFile("settings.json", JSON.stringify(value));
}

function cli(args, options = {}) {
	const result = spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", ...options });
	return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function json(result) {
	return JSON.parse(result.stdout);
}

const VALID_CHANGELOG = [
	"# Changelog",
	"",
	"All notable changes to this project will be documented in this file.",
	"",
	"## [Unreleased]",
	"",
	"## [1.2.0] - 2026-01-02",
	"",
	"### Added",
	"",
	"- A feature",
	"",
	"[Unreleased]: https://example.com/compare/v1.2.0...HEAD",
	"[1.2.0]: https://example.com/releases/v1.2.0",
	"",
].join("\n");

const INVALID_CHANGELOG = ["# Changelog", "", "## [1.0.0] - 2026-01-01", "", "### Misc", "", "- x", ""].join("\n");

test("version prints the plugin package version", () => {
	const result = cli(["version"]);
	assert.equal(result.status, 0);
	assert.equal(result.stdout, `${PACKAGE.version}\n`);
	assert.equal(result.stderr, "");
	assert.match(result.stdout, /^\d+\.\d+\.\d+/u);
});

test("--help and -h print usage naming the supported commands", () => {
	for (const args of [["--help"], ["-h"], ["commit-msg", "--help"], ["changelog", "-h"]]) {
		const result = cli(args);
		assert.equal(result.status, 0, JSON.stringify(args));
		assert.equal(result.stderr, "", JSON.stringify(args));
		for (const word of ["Usage", "commit-msg", "changelog", "version", "--json", "--settings"]) {
			assert.ok(result.stdout.includes(word), `${JSON.stringify(args)} usage mentions ${word}`);
		}
	}
});

test("missing or unknown commands print usage and exit 2", () => {
	for (const args of [[], ["frobnicate"], ["commit"], ["--frobnicate"]]) {
		const result = cli(args);
		assert.equal(result.status, 2, JSON.stringify(args));
		assert.equal(result.stdout, "", JSON.stringify(args));
		assert.ok(result.stderr.includes("Usage"), JSON.stringify(args));
		for (const word of ["commit-msg", "changelog", "version"]) {
			assert.ok(result.stderr.includes(word), `${JSON.stringify(args)} stderr mentions ${word}`);
		}
	}
});

test("commit-msg validates a file and stays quiet on success", () => {
	const message = writeFile("message.txt", "feat(parser): add arrays\n\nBody paragraph.\n\nBREAKING CHANGE: arrays are required\n");
	const result = cli(["commit-msg", message, "--settings", MISSING_SETTINGS]);
	assert.equal(result.status, 0);
	assert.equal(result.stdout, "");
	assert.equal(result.stderr, "");
});

test("commit-msg reports an invalid header at its line and exits 1", () => {
	const message = writeFile("message.txt", "update stuff\n");
	const result = cli(["commit-msg", message, "--settings", MISSING_SETTINGS]);
	assert.equal(result.status, 1);
	assert.equal(result.stdout, "");
	assert.ok(result.stderr.includes(`${message}:1:`), result.stderr);
	assert.ok(result.stderr.includes("<type>[(scope)][!]: <description>"), result.stderr);
});

test("commit-msg names the allowed types for an unknown type", () => {
	const message = writeFile("message.txt", "feet: x\n");
	const result = cli(["commit-msg", message, "--settings", MISSING_SETTINGS]);
	assert.equal(result.status, 1);
	assert.ok(result.stderr.includes(`${message}:1:`), result.stderr);
	assert.ok(result.stderr.includes("feet"), result.stderr);
	assert.ok(result.stderr.includes("feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert"), result.stderr);
});

test("commit-msg reports a missing blank line before the body", () => {
	const message = writeFile("message.txt", "feat: x\nbody right away\n");
	const result = cli(["commit-msg", message, "--settings", MISSING_SETTINGS]);
	assert.equal(result.status, 1);
	assert.equal(result.stdout, "");
	assert.ok(result.stderr.includes(`${message}:2:`), result.stderr);
	assert.match(result.stderr, /blank line/u);
});

test("commit-msg --json prints the result object and exits 0 when valid", () => {
	const message = writeFile("message.txt", "fix!: drop old flag\n");
	const result = cli(["commit-msg", message, "--settings", MISSING_SETTINGS, "--json"]);
	assert.equal(result.status, 0);
	assert.equal(result.stderr, "");
	assert.deepEqual(json(result), { ok: true, command: "commit-msg", errors: [] });
});

test("commit-msg --json prints machine-readable errors and exits 1 when invalid", () => {
	const message = writeFile("message.txt", "update stuff\n");
	const result = cli(["commit-msg", message, "--json", "--settings", MISSING_SETTINGS]);
	assert.equal(result.status, 1);
	assert.equal(result.stderr, "");
	const payload = json(result);
	assert.equal(payload.ok, false);
	assert.equal(payload.command, "commit-msg");
	assert.ok(Array.isArray(payload.errors) && payload.errors.length === 1);
	assert.equal(payload.errors[0].line, 1);
	assert.equal(payload.errors[0].rule, "header");
	assert.equal(typeof payload.errors[0].message, "string");
	assert.ok(payload.errors[0].message.length > 0);
});

test("commit-msg --json reports an empty message without a line", () => {
	const message = writeFile("message.txt", "");
	const result = cli(["commit-msg", message, "--json", "--settings", MISSING_SETTINGS]);
	assert.equal(result.status, 1);
	const payload = json(result);
	assert.equal(payload.ok, false);
	assert.equal(payload.errors[0].rule, "empty");
	assert.equal(payload.errors[0].line, undefined);
});

test("conventionalCommits false skips validation quietly and reports skipped under --json", () => {
	const settings = writeSettings({ conventionalCommits: false });
	const message = writeFile("message.txt", "update stuff\n");

	let result = cli(["commit-msg", message, "--settings", settings]);
	assert.equal(result.status, 0);
	assert.equal(result.stdout, "");
	assert.equal(result.stderr, "");

	result = cli(["commit-msg", "--settings", settings, "--json", message]);
	assert.equal(result.status, 0);
	assert.equal(result.stderr, "");
	assert.deepEqual(json(result), { ok: true, command: "commit-msg", skipped: true, errors: [] });
});

test("conventionalCommits true validates normally", () => {
	const settings = writeSettings({ conventionalCommits: true });
	const message = writeFile("message.txt", "update stuff\n");
	const result = cli(["commit-msg", message, "--settings", settings]);
	assert.equal(result.status, 1);
	assert.ok(result.stderr.includes(`${message}:1:`), result.stderr);
});

test("the default settings document is read from the harness home", () => {
	const home = join(workdir, "home");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	writeFileSync(join(home, ".dsh", "hiss-work.json"), JSON.stringify({ conventionalCommits: false }));
	const message = writeFile("message.txt", "update stuff\n");
	const env = { ...process.env, HOME: home, USERPROFILE: home };
	const result = cli(["commit-msg", message, "--json"], { env });
	assert.equal(result.status, 0, result.stderr);
	assert.deepEqual(json(result), { ok: true, command: "commit-msg", skipped: true, errors: [] });
});

test("a missing or corrupt settings document keeps commit validation enabled", () => {
	const message = writeFile("message.txt", "update stuff\n");
	const corrupt = writeFile("corrupt.json", "{ not json");
	for (const settings of [MISSING_SETTINGS, corrupt]) {
		const result = cli(["commit-msg", message, "--settings", settings]);
		assert.equal(result.status, 1, settings);
		assert.ok(result.stderr.includes(`${message}:1:`), result.stderr);
	}
});

test("commit-msg accepts - for stdin", () => {
	let result = cli(["commit-msg", "-", "--settings", MISSING_SETTINGS], { input: "feat: from stdin\n" });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout, "");
	assert.equal(result.stderr, "");

	result = cli(["commit-msg", "-", "--settings", MISSING_SETTINGS], { input: "update stuff\n" });
	assert.equal(result.status, 1);
	assert.match(result.stderr, /^-:1: /u);
});

test("commit-msg usage errors exit 2", () => {
	const message = writeFile("message.txt", "feat: x\n");
	const extra = writeFile("other.txt", "feat: y\n");
	const cases = [
		["commit-msg"],
		["commit-msg", "--settings", MISSING_SETTINGS],
		["commit-msg", message, extra, "--settings", MISSING_SETTINGS],
		["commit-msg", message, "--frobnicate"],
		["commit-msg", message, "--settings"],
		["commit-msg", message, "--settings", MISSING_SETTINGS, "--json", "stray"],
	];
	for (const args of cases) {
		const result = cli(args);
		assert.equal(result.status, 2, JSON.stringify(args));
		assert.equal(result.stdout, "", JSON.stringify(args));
		assert.ok(result.stderr.length > 0, JSON.stringify(args));
	}
});

test("an unreadable commit-msg file exits 2 with a clear message", () => {
	const missing = join(workdir, "missing-message.txt");
	let result = cli(["commit-msg", missing, "--settings", MISSING_SETTINGS]);
	assert.equal(result.status, 2);
	assert.equal(result.stdout, "");
	assert.match(result.stderr, /cannot read/u);
	assert.ok(result.stderr.includes(missing), result.stderr);

	result = cli(["commit-msg", missing, "--json", "--settings", MISSING_SETTINGS]);
	assert.equal(result.status, 2);
	assert.equal(result.stderr, "");
	const payload = json(result);
	assert.equal(payload.ok, false);
	assert.equal(payload.command, "commit-msg");
	assert.equal(payload.errors.length, 1);
	assert.equal(payload.errors[0].rule, "io");
	assert.ok(payload.errors[0].message.includes(missing));
});

test("changelog validates the given path and stays quiet on success", () => {
	const changelog = writeFile("CHANGELOG.md", VALID_CHANGELOG);
	let result = cli(["changelog", changelog]);
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout, "");
	assert.equal(result.stderr, "");

	result = cli(["changelog", changelog, "--json"]);
	assert.equal(result.status, 0);
	assert.equal(result.stderr, "");
	assert.deepEqual(json(result), { ok: true, command: "changelog", errors: [] });
});

test("changelog defaults to ./CHANGELOG.md in the current directory", () => {
	const validDir = join(workdir, "valid-cwd");
	const invalidDir = join(workdir, "invalid-cwd");
	mkdirSync(validDir, { recursive: true });
	mkdirSync(invalidDir, { recursive: true });
	writeFileSync(join(validDir, "CHANGELOG.md"), VALID_CHANGELOG);
	writeFileSync(join(invalidDir, "CHANGELOG.md"), INVALID_CHANGELOG);

	let result = cli(["changelog"], { cwd: validDir });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout, "");
	assert.equal(result.stderr, "");

	result = cli(["changelog"], { cwd: invalidDir });
	assert.equal(result.status, 1);
	assert.equal(result.stdout, "");
	assert.match(result.stderr, /CHANGELOG\.md:5: /u);
	assert.match(result.stderr, /Misc/u);

	result = cli(["changelog", "--json"], { cwd: invalidDir });
	assert.equal(result.status, 1);
	assert.equal(result.stderr, "");
	const payload = json(result);
	assert.equal(payload.ok, false);
	assert.equal(payload.command, "changelog");
	assert.equal(payload.errors[0].line, 5);
	assert.equal(payload.errors[0].rule, "section-type");
	assert.match(payload.errors[0].message, /Misc/u);
});

test("changelog reports structural errors at their line and exits 1", () => {
	const changelog = writeFile("CHANGELOG.md", INVALID_CHANGELOG);
	const result = cli(["changelog", changelog]);
	assert.equal(result.status, 1);
	assert.equal(result.stdout, "");
	assert.ok(result.stderr.includes(`${changelog}:5:`), result.stderr);
	assert.ok(result.stderr.includes("Added, Changed, Deprecated, Removed, Fixed, Security"), result.stderr);
});

test("an unreadable changelog exits 2 with text or JSON diagnostics", () => {
	const missing = join(workdir, "missing-changelog.md");
	let result = cli(["changelog", missing]);
	assert.equal(result.status, 2);
	assert.equal(result.stdout, "");
	assert.match(result.stderr, /cannot read/u);
	assert.ok(result.stderr.includes(missing), result.stderr);

	result = cli(["changelog", missing, "--json"]);
	assert.equal(result.status, 2);
	assert.equal(result.stderr, "");
	const payload = json(result);
	assert.equal(payload.ok, false);
	assert.equal(payload.command, "changelog");
	assert.equal(payload.errors[0].rule, "io");
});

test("changelog usage errors exit 2", () => {
	const changelog = writeFile("CHANGELOG.md", VALID_CHANGELOG);
	const other = writeFile("OTHER.md", VALID_CHANGELOG);
	for (const args of [
		["changelog", changelog, other],
		["changelog", "--frobnicate"],
		["changelog", "--settings", MISSING_SETTINGS],
	]) {
		const result = cli(args);
		assert.equal(result.status, 2, JSON.stringify(args));
		assert.equal(result.stdout, "", JSON.stringify(args));
		assert.ok(result.stderr.length > 0, JSON.stringify(args));
	}
});

test("runs identically with an empty PATH", () => {
	const env = { ...process.env, PATH: "" };
	const validMessage = writeFile("valid-message.txt", "feat: x\n");
	const invalidMessage = writeFile("invalid-message.txt", "update stuff\n");
	const validChangelog = writeFile("VALID-CHANGELOG.md", VALID_CHANGELOG);
	const invalidChangelog = writeFile("INVALID-CHANGELOG.md", INVALID_CHANGELOG);

	assert.equal(cli(["version"], { env }).status, 0);
	assert.equal(cli(["help"]).status, 2);
	assert.equal(cli(["--help"], { env }).status, 0);
	assert.equal(cli(["commit-msg", validMessage, "--settings", MISSING_SETTINGS], { env }).status, 0);
	assert.equal(cli(["commit-msg", invalidMessage, "--settings", MISSING_SETTINGS], { env }).status, 1);
	assert.equal(cli(["changelog", validChangelog], { env }).status, 0);
	const invalid = cli(["changelog", invalidChangelog], { env });
	assert.equal(invalid.status, 1);
	assert.ok(invalid.stderr.includes(`${invalidChangelog}:5:`), invalid.stderr);
});
