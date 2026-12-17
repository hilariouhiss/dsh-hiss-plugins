import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const lock = JSON.parse(readFileSync(new URL("../upstream.lock.json", import.meta.url), "utf8"));

test("the lock pins the vendored OpenSpec version and Superpowers commit", () => {
	assert.equal(lock.openspec.version, "2.4.1");
	assert.equal(lock.openspec.package, "@fission-ai/openspec");
	assert.match(lock.openspec.bundledSkillsTreeHash, /^[0-9a-f]{64}$/u);
	assert.match(lock.superpowers.commit, /^[0-9a-f]{40}$/u);
	assert.ok(lock.superpowers.skills.includes("test-driven-development"));
	for (const name of ["brainstorming", "writing-plans", "hanging-or-fake"]) assert.ok(!lock.superpowers.skills.includes(name));
});

test("the offline lock check proves the vendored bytes match", () => {
	const result = spawnSync(process.execPath, ["scripts/sync-upstream.mjs", "--check"], { cwd: root, encoding: "utf8" });
	assert.equal(result.status, 0, result.stderr + result.stdout);
	assert.match(result.stdout, /upstream lock OK/u);
});

test("every vendored CLI file is tracked by Git, including nested node_modules", () => {
	const vendor = join(root, "dsh-hiss-plugins", "vendor", "openspec");
	const files = [];
	function walk(directory, prefix = "") {
		for (const entry of readdirSync(directory, { withFileTypes: true })) {
			const relative = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
			if (entry.isDirectory()) walk(join(directory, entry.name), relative);
			else if (entry.isFile()) files.push(`dsh-hiss-plugins/vendor/openspec/${relative}`);
		}
	}
	walk(vendor);
	const result = spawnSync("git", ["ls-files", "--", "dsh-hiss-plugins/vendor/openspec"], { cwd: root, encoding: "utf8" });
	assert.equal(result.status, 0, result.stderr);
	const tracked = result.stdout.split(/\r?\n/u).filter(Boolean).sort();
	const missing = files.filter((file) => !tracked.includes(file));
	assert.deepEqual(missing, [], "vendored files ignored or not added to Git disappear on a clean checkout");
	assert.equal(tracked.length, files.length, "Git must track exactly the vendored files this checkout has");
});

test("the shipped manifest carries vendor bytes, lock and notices", () => {
	const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
	for (const entry of ["vendor/", "upstream.lock.json", "THIRD_PARTY_NOTICES.md"]) assert.ok(manifest.files.includes(entry), entry);
});
