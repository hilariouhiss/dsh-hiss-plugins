import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const lock = JSON.parse(readFileSync(new URL("../upstream.lock.json", import.meta.url), "utf8"));

test("the lock pins the vendored OpenSpec version and Superpowers commit", () => {
	assert.equal(lock.openspec.version, "2.4.1");
	assert.equal(lock.openspec.package, "@fission-ai/openspec");
	assert.match(lock.superpowers.commit, /^[0-9a-f]{40}$/u);
	assert.ok(lock.superpowers.skills.includes("test-driven-development"));
	for (const name of ["brainstorming", "writing-plans", "hanging-or-fake"]) assert.ok(!lock.superpowers.skills.includes(name));
});

test("the offline lock check proves the vendored bytes match", () => {
	const result = spawnSync(process.execPath, ["scripts/sync-upstream.mjs", "--check"], { cwd: root, encoding: "utf8" });
	assert.equal(result.status, 0, result.stderr + result.stdout);
	assert.match(result.stdout, /upstream lock OK/u);
});

test("the shipped manifest carries vendor bytes, lock and notices", () => {
	const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
	for (const entry of ["vendor/", "upstream.lock.json", "THIRD_PARTY_NOTICES.md"]) assert.ok(manifest.files.includes(entry), entry);
});
