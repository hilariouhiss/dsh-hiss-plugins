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

test("the only setting defaults to off", () => {
	assert.deepEqual(SETTING_KEYS, ["initMode"]);
	assert.deepEqual(emptySettings(), { initMode: "off" });
});

test("normalization accepts only the three modes", () => {
	for (const initMode of ["always", "smart", "off"]) {
		assert.deepEqual(normalizeSettings({ initMode, extra: true }), { initMode });
	}
	for (const raw of [null, "nope", {}, { initMode: "auto" }, { initMode: true }, { autoInitOpenspec: true }, { autoInitCodegraph: true }]) {
		assert.deepEqual(normalizeSettings(raw), emptySettings());
	}
});

test("legacy switches migrate to always only when both were enabled", () => {
	assert.deepEqual(normalizeSettings({ autoInitOpenspec: true, autoInitCodegraph: true }), { initMode: "always" });
	assert.deepEqual(normalizeSettings({ autoInitOpenspec: true, autoInitCodegraph: false }), { initMode: "off" });
	assert.deepEqual(normalizeSettings({ autoInitOpenspec: false, autoInitCodegraph: true }), { initMode: "off" });
	assert.deepEqual(normalizeSettings({ autoInitOpenspec: false, autoInitCodegraph: false }), { initMode: "off" });
});

test("a valid new mode wins over legacy switches", () => {
	assert.deepEqual(normalizeSettings({ initMode: "smart", autoInitOpenspec: true, autoInitCodegraph: true }), { initMode: "smart" });
	assert.deepEqual(normalizeSettings({ initMode: "off", autoInitOpenspec: true, autoInitCodegraph: true }), { initMode: "off" });
	assert.deepEqual(normalizeSettings({ initMode: "auto", autoInitOpenspec: true, autoInitCodegraph: true }), { initMode: "always" });
});

test("withSetting copies and only accepts initMode with a known string mode", () => {
	const current = { initMode: "always" };
	assert.deepEqual(withSetting(current, "initMode", "smart"), { initMode: "smart" });
	assert.equal(current.initMode, "always", "the input is never mutated");
	assert.deepEqual(withSetting(current, "autoInitCodegraph", true), current);
	assert.deepEqual(withSetting(current, "unknown", "off"), current);
	assert.deepEqual(withSetting(current, "initMode", true), current);
	assert.deepEqual(withSetting(current, "initMode", "auto"), current);
});

test("the settings path lives under the harness home", () => {
	assert.equal(settingsPath("C:/home"), join("C:/home", ".dsh", "hiss-plugins.json"));
});

test("a missing or corrupt document reads as off", async () => {
	const dir = workspace();
	assert.deepEqual(await readSettings(join(dir, "missing.json")), emptySettings());
	const bad = join(dir, "bad.json");
	writeFileSync(bad, "{not json");
	assert.deepEqual(await readSettings(bad), emptySettings());
});

test("legacy files read through migration without being rewritten", async () => {
	const dir = workspace();
	const bothOn = join(dir, "both-on.json");
	const legacy = JSON.stringify({ autoInitOpenspec: true, autoInitCodegraph: true });
	writeFileSync(bothOn, legacy);
	assert.deepEqual(await readSettings(bothOn), { initMode: "always" });
	assert.equal(readFileSync(bothOn, "utf8"), legacy);
	const mixed = join(dir, "mixed.json");
	writeFileSync(mixed, JSON.stringify({ autoInitOpenspec: true, autoInitCodegraph: false }));
	assert.deepEqual(await readSettings(mixed), { initMode: "off" });
});

test("a failed write leaves no temporary file behind", async () => {
	const dir = workspace();
	const path = join(dir, "settings.json");
	mkdirSync(path);
	await assert.rejects(() => writeSettings(path, { initMode: "always" }));
	assert.deepEqual(readdirSync(dir).filter((name) => name.endsWith(".tmp")), []);
});

test("a write round-trips only initMode through normalization", async () => {
	const dir = workspace();
	const path = join(dir, "nested", "hiss-plugins.json");
	await writeSettings(path, { initMode: "smart", autoInitOpenspec: true, autoInitCodegraph: true, extra: 1 });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { initMode: "smart" });
	assert.deepEqual(await readSettings(path), { initMode: "smart" });
	await writeSettings(path, { autoInitOpenspec: true, autoInitCodegraph: true });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { initMode: "always" });
});
