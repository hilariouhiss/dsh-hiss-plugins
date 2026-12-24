import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
	AGENTS_MD_FINGERPRINT_VERSION,
	IGNORED_DIRS,
	MANIFEST_NAMES,
	agentsFileHash,
	fingerprintOf,
} from "../../lib/agents-md/fingerprint.js";

const dirs = [];
function workspace() {
	const dir = mkdtempSync(join(tmpdir(), "hiss-agents-md-fingerprint-"));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function write(root, relative, content) {
	const path = join(root, ...relative.split("/"));
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, content);
	return path;
}

const HEX = /^[0-9a-f]{64}$/u;

test("exports the version, manifest names and ignored directory names", () => {
	assert.equal(AGENTS_MD_FINGERPRINT_VERSION, 1);
	assert.ok(MANIFEST_NAMES instanceof Set);
	assert.deepEqual([...MANIFEST_NAMES].sort(), [
		"Cargo.toml",
		"Gemfile",
		"Makefile",
		"Taskfile.yaml",
		"Taskfile.yml",
		"composer.json",
		"go.mod",
		"justfile",
		"package.json",
		"pnpm-workspace.yaml",
		"pyproject.toml",
	].sort());
	assert.ok(IGNORED_DIRS instanceof Set);
	assert.deepEqual([...IGNORED_DIRS].sort(), [
		".cache",
		".codegraph",
		".dsh-hiss-work",
		".git",
		".hiss",
		".idea",
		".next",
		".nuxt",
		".pnpm-store",
		".superpowers",
		".venv",
		".vscode",
		"__pycache__",
		"build",
		"coverage",
		"dist",
		"node_modules",
		"out",
		"venv",
	].sort());
});

test("the same tree yields the same 64-character hex digest", () => {
	const root = workspace();
	write(root, "package.json", "{\"name\":\"demo\"}\n");
	write(root, "src/index.js", "export {};\n");
	const first = fingerprintOf(root);
	const second = fingerprintOf(root);
	assert.match(first, HEX);
	assert.equal(first, second);
});

test("the digest follows the documented byte layout", () => {
	const root = workspace();
	write(root, "package.json", "{\"name\":\"demo\"}\n");
	write(root, "packages/web/package.json", "{\"name\":\"web\"}\n");
	const expected = createHash("sha256")
		.update("v1\npackage.json\npackages\npackage.json\0{\"name\":\"demo\"}\n\npackages/web/package.json\0{\"name\":\"web\"}\n")
		.digest("hex");
	assert.equal(fingerprintOf(root), expected);
});

test("manifest content changes move the digest at root and nested levels", () => {
	const root = workspace();
	write(root, "package.json", "{\"name\":\"demo\",\"version\":\"1.0.0\"}\n");
	write(root, "packages/web/package.json", "{\"scripts\":{\"test\":\"node --test\"}}\n");
	const before = fingerprintOf(root);
	write(root, "package.json", "{\"name\":\"demo\",\"version\":\"2.0.0\"}\n");
	const afterRoot = fingerprintOf(root);
	assert.notEqual(afterRoot, before);
	write(root, "packages/web/package.json", "{\"scripts\":{\"test\":\"node --test test/\"}}\n");
	assert.notEqual(fingerprintOf(root), afterRoot);
});

test("every manifest name is recognized", () => {
	for (const name of MANIFEST_NAMES) {
		const root = workspace();
		write(root, "package.json", "{}");
		write(root, "README.md", "docs");
		const before = fingerprintOf(root);
		write(root, name, "first");
		const withManifest = fingerprintOf(root);
		if (name === "package.json") {
			assert.notEqual(withManifest, before, `${name} content counts`);
			write(root, name, "second");
			assert.notEqual(fingerprintOf(root), withManifest, `${name} changes count`);
			continue;
		}
		write(root, name, "second");
		assert.notEqual(fingerprintOf(root), withManifest, `${name} is recognized`);
	}
});

test("top-level entry names count; non-manifest file contents do not", () => {
	const root = workspace();
	write(root, "package.json", "{}");
	write(root, "README.md", "one");
	const before = fingerprintOf(root);
	write(root, "README.md", "two");
	assert.equal(fingerprintOf(root), before, "non-manifest content is excluded");
	write(root, "docs/notes.md", "hi");
	assert.notEqual(fingerprintOf(root), before, "a new top-level entry counts");
	const withDocs = fingerprintOf(root);
	write(root, "notes.txt", "hi");
	assert.notEqual(fingerprintOf(root), withDocs, "a new top-level file counts");
	const withNotes = fingerprintOf(root);
	rmSync(join(root, "notes.txt"));
	assert.equal(fingerprintOf(root), withDocs, "removing a top-level entry counts");
	assert.notEqual(fingerprintOf(root), withNotes);
});

test("AGENTS.md, env files and timestamps never enter the digest", () => {
	const root = workspace();
	write(root, "package.json", "{}");
	write(root, "README.md", "docs");
	write(root, "nested/keep.txt", "stay");
	const before = fingerprintOf(root);
	write(root, "AGENTS.md", "# AGENTS\n");
	assert.equal(fingerprintOf(root), before);
	write(root, "AGENTS.md", "# AGENTS\nchanged\n");
	assert.equal(fingerprintOf(root), before);
	write(root, ".env", "SECRET=1\n");
	write(root, ".env.local", "SECRET=2\n");
	write(root, "nested/.env", "SECRET=3\n");
	assert.equal(fingerprintOf(root), before);
	const later = new Date(Date.now() + 60_000);
	utimesSync(join(root, "package.json"), later, later);
	utimesSync(join(root, "README.md"), later, later);
	assert.equal(fingerprintOf(root), before);
});

test("ignored directories are neither listed nor descended into", () => {
	const root = workspace();
	write(root, "package.json", "{}");
	write(root, "src/app.js", "x");
	const before = fingerprintOf(root);
	for (const name of IGNORED_DIRS) {
		write(root, `${name}/package.json`, "{\"ignored\":true}");
		write(root, `${name}/nested/package.json`, "{\"ignored\":true}");
	}
	assert.equal(fingerprintOf(root), before, "ignored root directories add nothing and their manifests are skipped");
	write(root, "src/node_modules/package.json", "{\"new\":true}");
	assert.equal(fingerprintOf(root), before, "ignored directories are skipped at any nested level");
	write(root, "src/.hiss/package.json", "{\"new\":true}");
	assert.equal(fingerprintOf(root), before);
	write(root, "src/app.js", "y");
	assert.equal(fingerprintOf(root), before, "non-manifest content at nested levels is excluded");
});

test("manifests down to three directory levels below the root count; deeper ones do not", () => {
	const root = workspace();
	write(root, "package.json", "{}");
	const base = fingerprintOf(root);
	for (const relative of ["a/package.json", "a/b/package.json", "a/b/c/package.json"]) {
		const previous = fingerprintOf(root);
		write(root, relative, `{"v":"${relative}"}`);
		const added = fingerprintOf(root);
		assert.notEqual(added, previous, `${relative} counts`);
		write(root, relative, `{"v":"${relative}-changed"}`);
		assert.notEqual(fingerprintOf(root), added, `${relative} content changes count`);
	}
	assert.notEqual(fingerprintOf(root), base);
	const beforeDeep = fingerprintOf(root);
	write(root, "a/b/c/d/package.json", "{\"deep\":true}");
	assert.equal(fingerprintOf(root), beforeDeep, "a manifest four directory levels down is excluded");
	write(root, "a/b/c/d/e/Makefile", "all:");
	assert.equal(fingerprintOf(root), beforeDeep);
});

test("manifests use forward-slash relative paths regardless of platform", () => {
	const root = workspace();
	write(root, "packages/web/package.json", "{\"name\":\"web\"}");
	write(root, "packages/web/Makefile", "test:");
	const digest = fingerprintOf(root);
	assert.match(digest, HEX);
	const expected = createHash("sha256")
		.update("v1\npackages\npackages/web/Makefile\0test:\npackages/web/package.json\0{\"name\":\"web\"}")
		.digest("hex");
	assert.equal(digest, expected);
});

test("a missing or unreadable root throws", () => {
	const root = workspace();
	assert.throws(() => fingerprintOf(join(root, "does-not-exist")));
	const file = write(root, "plain.txt", "x");
	assert.throws(() => fingerprintOf(file));
});

test("agentsFileHash hashes file bytes and returns null when the file is absent", () => {
	const root = workspace();
	const missing = join(root, "AGENTS.md");
	assert.equal(agentsFileHash(missing), null);
	const path = write(root, "AGENTS.md", "# AGENTS\n");
	const expected = createHash("sha256").update(readFileSync(path)).digest("hex");
	assert.equal(agentsFileHash(path), expected);
	assert.match(agentsFileHash(path), HEX);
	write(root, "AGENTS.md", "# AGENTS\nupdated\n");
	assert.notEqual(agentsFileHash(path), expected);
	const binary = join(root, "binary.bin");
	writeFileSync(binary, Buffer.from([0, 255, 1, 2]));
	assert.equal(agentsFileHash(binary), createHash("sha256").update(Buffer.from([0, 255, 1, 2])).digest("hex"));
});
