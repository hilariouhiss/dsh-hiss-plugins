import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { requireRoot, resolveRoot } from "../../lib/hiss-cli/root.js";
import { runCli, tempProject, writeFiles } from "./helpers.js";

test("resolves the nearest ancestor containing .hiss/", (t) => {
	const root = tempProject(t);
	writeFiles(root, { ".hiss/config.yaml": "schema: spec-driven\n", "a/b/.keep": "" });
	const nested = join(root, "a", "b");
	const resolved = resolveRoot(nested);
	assert.equal(resolved.path, root);
	assert.equal(resolved.source, "nearest");
	const again = resolveRoot(root);
	assert.equal(again.path, root);
});

test("returns null when no ancestor contains .hiss/", (t) => {
	const dir = tempProject(t);
	assert.equal(resolveRoot(dir), null);
	assert.throws(() => requireRoot(dir), (error) => {
		assert.equal(error.code, "no_hiss_root");
		assert.match(error.message, /no .hiss root/iu);
		assert.match(error.recovery, /init/u);
		return true;
	});
});

test("a read command without a root reports a machine-readable error and creates nothing", (t) => {
	const cwd = tempProject(t);
	writeFiles(cwd, { "README.md": "project\n" });
	const before = readdirSync(cwd).sort();
	const result = runCli(["list", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
	assert.equal(result.json.error.code, "no_hiss_root");
	assert.match(result.json.error.message, /no .hiss root/iu);
	assert.match(result.json.error.recovery, /hiss-cli init/u);
	assert.deepEqual(readdirSync(cwd).sort(), before);
});

test("new change does not create a root as a side effect", (t) => {
	const cwd = tempProject(t);
	const result = runCli(["new", "change", "demo", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.error.code, "no_hiss_root");
	assert.deepEqual(readdirSync(cwd), []);
});

test("a project with only the former openspec/ layout is not recognized", (t) => {
	const cwd = tempProject(t);
	writeFiles(cwd, {
		"openspec/config.yaml": "schema: spec-driven\n",
		"openspec/changes/demo/.openspec.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
	});
	const before = readdirSync(cwd).sort();
	const result = runCli(["list", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
	assert.equal(result.json.error.code, "no_hiss_root");
	assert.match(result.json.error.recovery, /hiss-cli init/u);
	assert.deepEqual(readdirSync(cwd).sort(), before);
});

test("commands search upwards from a nested working directory", (t) => {
	const root = tempProject(t);
	writeFiles(root, { ".hiss/config.yaml": "schema: spec-driven\n" });
	const nested = join(root, "src", "deep");
	mkdirSync(nested, { recursive: true });
	const result = runCli(["context", "--json"], { cwd: nested });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, root);
});
