import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	SETTING_KEYS,
	emptySettings,
	normalizeSettings,
	readSettings,
	settingsPath,
	withSetting,
	writeSettings,
} from "../../lib/setup/settings.js";

const dirs = [];
function workspace() {
	const dir = mkdtempSync(join(tmpdir(), "hiss-setup-"));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

test("the default switches are both off", () => {
	assert.deepEqual(SETTING_KEYS, ["autoInitOpenspec", "autoInitCodegraph"]);
	assert.deepEqual(emptySettings(), { autoInitOpenspec: false, autoInitCodegraph: false });
});

test("normalization keeps booleans and drops everything else", () => {
	assert.deepEqual(normalizeSettings(null), emptySettings());
	assert.deepEqual(normalizeSettings("nope"), emptySettings());
	assert.deepEqual(
		normalizeSettings({ autoInitOpenspec: true, autoInitCodegraph: "yes", extra: true }),
		{ autoInitOpenspec: true, autoInitCodegraph: false },
	);
});

test("withSetting copies and only accepts a known key with a boolean", () => {
	const current = { autoInitOpenspec: true, autoInitCodegraph: false };
	assert.deepEqual(withSetting(current, "autoInitCodegraph", true), { autoInitOpenspec: true, autoInitCodegraph: true });
	assert.equal(current.autoInitCodegraph, false, "the input is never mutated");
	assert.deepEqual(withSetting(current, "unknown", true), current);
	assert.deepEqual(withSetting(current, "autoInitCodegraph", "yes"), current);
});

test("the settings path lives under the harness home", () => {
	assert.equal(settingsPath("C:/home"), join("C:/home", ".dsh", "hiss-plugins.json"));
});

test("a missing or corrupt document reads as both switches off", async () => {
	const dir = workspace();
	assert.deepEqual(await readSettings(join(dir, "missing.json")), emptySettings());
	const bad = join(dir, "bad.json");
	writeFileSync(bad, "{not json");
	assert.deepEqual(await readSettings(bad), emptySettings());
});

test("a failed write leaves no temporary file behind", async () => {
	const dir = workspace();
	const path = join(dir, "settings.json");
	mkdirSync(path);
	await assert.rejects(() => writeSettings(path, { autoInitOpenspec: true, autoInitCodegraph: false }));
	assert.deepEqual(readdirSync(dir).filter((name) => name.endsWith(".tmp")), []);
});

test("a write round-trips through the normalized document", async () => {
	const dir = workspace();
	const path = join(dir, "nested", "hiss-plugins.json");
	await writeSettings(path, { autoInitOpenspec: true, autoInitCodegraph: "ignored", extra: 1 });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { autoInitOpenspec: true, autoInitCodegraph: false });
	assert.deepEqual(await readSettings(path), { autoInitOpenspec: true, autoInitCodegraph: false });
});
