import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { registeredSkillName, treeHash, upstreamSkillName } from "../../scripts/sync-upstream.mjs";

const pkg = fileURLToPath(new URL("../", import.meta.url));
const repo = fileURLToPath(new URL("../../", import.meta.url));
const lockFile = join(pkg, "upstream.lock.json");
const lock = JSON.parse(readFileSync(lockFile, "utf8"));

/** Run the sync script from the repository root. */
function sync(...args) {
	return spawnSync(process.execPath, ["scripts/sync-upstream.mjs", ...args], { cwd: repo, encoding: "utf8", env: process.env });
}

/** Restore exact bytes for the files a test temporarily edits. */
function withRestore(files, body) {
	const originals = files.map((file) => [file, readFileSync(file)]);
	try {
		body();
	} finally {
		for (const [file, bytes] of originals) writeFileSync(file, bytes);
	}
}

test("the lock pins each source revision and per-skill base and derived hashes", () => {
	assert.equal(lock.openspec.package, "@fission-ai/openspec");
	assert.equal(lock.openspec.version, "2.4.1");
	assert.match(lock.superpowers.commit, /^[0-9a-f]{40}$/u);
	assert.equal(lock.ponytail.version, "4.9.0");
	assert.match(lock.ponytail.commit, /^[0-9a-f]{40}$/u);
	for (const source of ["superpowers", "ponytail", "openspec"]) {
		const names = Object.keys(lock[source].skills);
		assert.ok(names.length > 0, `${source} has skills`);
		for (const name of names) {
			const entry = lock[source].skills[name];
			assert.match(entry.base, /^[0-9a-f]{64}$/u, `${source}/${name} base`);
			assert.match(entry.derived, /^[0-9a-f]{64}$/u, `${source}/${name} derived`);
		}
	}
	assert.equal(lock.superpowers.skills["test-driven-development"] !== undefined, true);
	assert.ok(!Object.hasOwn(lock.superpowers.skills, "brainstorming"));
	assert.ok(!Object.hasOwn(lock, "vendor"));
	assert.equal(lock.openspec.treeHash, undefined);
	assert.equal(lock.openspec.bundledSkillsTreeHash, undefined);
	assert.equal(lock.openspec.entry, undefined);
});

test("the lock keys OpenSpec-derived skills by registered name", () => {
	const names = Object.keys(lock.openspec.skills);
	assert.equal(names.length, 13);
	assert.ok(names.includes("hiss"));
	assert.ok(names.includes("hiss-propose"));
	assert.ok(names.includes("hiss-bulk-archive-change"));
	for (const name of names) {
		assert.match(name, /^hiss(?:-[a-z-]+)?$/u, `${name} is a registered hiss name`);
		assert.notEqual(upstreamSkillName("openspec", name), name, `${name} maps to an upstream baseline`);
		assert.ok(existsSync(join(pkg, "upstream", "openspec", upstreamSkillName("openspec", name), "SKILL.md")), `${name} baseline exists under its upstream name`);
		assert.ok(existsSync(join(pkg, "lib", "skills", name, "SKILL.md")), `${name} derived skill exists under its registered name`);
	}
	for (const old of ["openspec", "openspec-propose", "openspec-explore", "openspec-apply-change"]) {
		assert.equal(Object.hasOwn(lock.openspec.skills, old), false, `${old} must not stay a lock key`);
	}
});

test("skill names map between registered and upstream names per source", () => {
	assert.equal(upstreamSkillName("openspec", "hiss"), "openspec");
	assert.equal(upstreamSkillName("openspec", "hiss-propose"), "openspec-propose");
	assert.equal(upstreamSkillName("openspec", "hiss-bulk-archive-change"), "openspec-bulk-archive-change");
	assert.equal(registeredSkillName("openspec", "openspec"), "hiss");
	assert.equal(registeredSkillName("openspec", "openspec-propose"), "hiss-propose");
	assert.equal(registeredSkillName("openspec", "openspec-bulk-archive-change"), "hiss-bulk-archive-change");
	assert.equal(upstreamSkillName("superpowers", "test-driven-development"), "test-driven-development");
	assert.equal(registeredSkillName("superpowers", "test-driven-development"), "test-driven-development");
	assert.equal(upstreamSkillName("ponytail", "ponytail-audit"), "ponytail-audit");
	assert.equal(registeredSkillName("ponytail", "ponytail-audit"), "ponytail-audit");
	for (const name of Object.keys(lock.openspec.skills)) {
		assert.equal(registeredSkillName("openspec", upstreamSkillName("openspec", name)), name);
	}
});

test("the offline check passes against every baseline and derived tree", () => {
	const result = sync("--check");
	assert.equal(result.status, 0, result.stderr + result.stdout);
	assert.match(result.stdout, /upstream lock OK/u);
	assert.match(result.stdout, /OpenSpec 2\.4\.1/u);
});

test("the package ships upstream baselines, the lock and notices", () => {
	const manifest = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
	for (const entry of ["upstream/", "upstream.lock.json", "THIRD_PARTY_NOTICES.md"]) assert.ok(manifest.files.includes(entry), entry);
	assert.equal(manifest.files.includes("vendor/"), false);
});

test("one notice per source records repository, revision, license and changes", () => {
	const notices = [
		["upstream/superpowers/NOTICE.md", [/github\.com\/obra\/superpowers/u, /522986dabe61efd8bee711a6ffe30df679cf6195/u, /MIT License/u, /Derived first-party changes/u]],
		["upstream/ponytail/NOTICE.md", [/github\.com\/DietrichGebert\/ponytail/u, /v4\.9\.0/u, /507b62c8e4a0de8a4e14fb9027e7331a1f3abe73/u, /MIT License/u, /Derived first-party changes/u]],
		["upstream/openspec/NOTICE.md", [/github\.com\/Fission-AI\/OpenSpec/u, /@fission-ai\/openspec@2\.4\.1/u, /MIT License/u, /Derived first-party changes/u, /registered/iu, /`hiss`/u, /`hiss-propose`/u]],
		["upstream/legend-skills/NOTICE.md", [/github\.com\/legendapp\/legend-skills/u, /ae2899de0f3ae2f8e6242a644558c4547afcf0f0/u, /MIT License/u, /Changes:/u]],
	];
	for (const [relative, patterns] of notices) {
		const path = join(pkg, relative);
		assert.ok(existsSync(path), relative);
		const text = readFileSync(path, "utf8");
		for (const pattern of patterns) assert.match(text, pattern, relative);
	}
	for (const old of ["lib/ponytail/ponytail-NOTICE.md", "lib/workflow/openspec-skills-NOTICE.md", "lib/extend/simplify-NOTICE.md"]) {
		assert.equal(existsSync(join(pkg, old)), false, `${old} must be removed`);
	}
	const thirdParty = readFileSync(join(pkg, "THIRD_PARTY_NOTICES.md"), "utf8");
	for (const pattern of [/github\.com\/obra\/superpowers/u, /522986dabe61efd8bee711a6ffe30df679cf6195/u, /github\.com\/DietrichGebert\/ponytail/u, /4\.9\.0/u, /@fission-ai\/openspec@2\.4\.1/u, /github\.com\/legendapp\/legend-skills/u, /@colbymchenry\/codegraph@1\.6\.7 — MIT/u]) {
		assert.match(thirdParty, pattern);
	}
});

test("notices list registered OpenSpec-derived skill names", () => {
	const thirdParty = readFileSync(join(pkg, "THIRD_PARTY_NOTICES.md"), "utf8");
	assert.match(thirdParty, /- Skills: hiss, hiss-apply-change, hiss-archive-change, /u);
	assert.match(thirdParty, /hiss-bulk-archive-change/u);
	assert.match(thirdParty, /hiss-onboard/u);
	assert.match(thirdParty, /hiss-verify-change/u);
	assert.doesNotMatch(thirdParty, /\bopenspec-[a-z]/u, "THIRD_PARTY_NOTICES.md lists registered names, not upstream skill names");
	const result = sync("--notices");
	assert.equal(result.status, 0, result.stderr + result.stdout);
	assert.equal(readFileSync(join(pkg, "THIRD_PARTY_NOTICES.md"), "utf8"), thirdParty);
});

test("a moved baseline fails the offline check by skill name until accepted", () => {
	const baseline = join(pkg, "upstream", "ponytail", "ponytail-audit", "SKILL.md");
	const migrated = Buffer.concat([readFileSync(baseline), Buffer.from("\nbaseline moved\n", "utf8")]);
	withRestore([baseline, lockFile], () => {
		writeFileSync(baseline, migrated);
		const failed = sync("--check");
		assert.notEqual(failed.status, 0);
		assert.match(failed.stderr, /baseline mismatch: ponytail-audit/u);
		const accepted = sync("--accept", "ponytail-audit");
		assert.equal(accepted.status, 0, accepted.stderr + accepted.stdout);
		assert.match(accepted.stdout, /accepted ponytail-audit/u);
		const passed = sync("--check");
		assert.equal(passed.status, 0, passed.stderr + passed.stdout);
	});
});

test("an unaccepted derived edit fails the offline check by skill name and acceptance records it", () => {
	const derived = join(pkg, "lib", "skills", "ponytail-debt", "SKILL.md");
	const edited = Buffer.concat([readFileSync(derived), Buffer.from("\nHand edit awaiting acceptance.\n", "utf8")]);
	withRestore([derived, lockFile], () => {
		writeFileSync(derived, edited);
		const failed = sync("--check");
		assert.notEqual(failed.status, 0);
		assert.match(failed.stderr, /derived mismatch: ponytail-debt/u);
		const accepted = sync("--accept", "ponytail-debt");
		assert.equal(accepted.status, 0, accepted.stderr + accepted.stdout);
		const updated = JSON.parse(readFileSync(lockFile, "utf8"));
		assert.notEqual(updated.ponytail.skills["ponytail-debt"].derived, lock.ponytail.skills["ponytail-debt"].derived);
		assert.equal(updated.ponytail.skills["ponytail-debt"].base, lock.ponytail.skills["ponytail-debt"].base);
		const passed = sync("--check");
		assert.equal(passed.status, 0, passed.stderr + passed.stdout);
	});
});

test("an OpenSpec baseline mismatch names registered and upstream names and accepts the registered name", () => {
	const baseline = join(pkg, "upstream", "openspec", "openspec-propose", "SKILL.md");
	const migrated = Buffer.concat([readFileSync(baseline), Buffer.from("\nbaseline moved\n", "utf8")]);
	withRestore([baseline, lockFile], () => {
		writeFileSync(baseline, migrated);
		const failed = sync("--check");
		assert.notEqual(failed.status, 0);
		assert.match(failed.stderr, /baseline mismatch: hiss-propose \(openspec; upstream openspec-propose\)/u);
		const accepted = sync("--accept", "hiss-propose");
		assert.equal(accepted.status, 0, accepted.stderr + accepted.stdout);
		assert.match(accepted.stdout, /accepted hiss-propose \(openspec\)/u);
		const updated = JSON.parse(readFileSync(lockFile, "utf8"));
		assert.equal(updated.openspec.skills["hiss-propose"].base, treeHash(join(pkg, "upstream", "openspec", "openspec-propose")));
		assert.equal(updated.openspec.skills["hiss-propose"].derived, lock.openspec.skills["hiss-propose"].derived);
		assert.equal(Object.hasOwn(updated.openspec.skills, "openspec-propose"), false);
		const passed = sync("--check");
		assert.equal(passed.status, 0, passed.stderr + passed.stdout);
	});
});

test("an unaccepted hiss derived edit reports registered and upstream names and accepts the registered name", () => {
	const derived = join(pkg, "lib", "skills", "hiss-propose", "SKILL.md");
	const edited = Buffer.concat([readFileSync(derived), Buffer.from("\nHand edit awaiting acceptance.\n", "utf8")]);
	withRestore([derived, lockFile], () => {
		writeFileSync(derived, edited);
		const failed = sync("--check");
		assert.notEqual(failed.status, 0);
		assert.match(failed.stderr, /derived mismatch: hiss-propose \(openspec; upstream openspec-propose\)/u);
		const accepted = sync("--accept", "hiss-propose");
		assert.equal(accepted.status, 0, accepted.stderr + accepted.stdout);
		const updated = JSON.parse(readFileSync(lockFile, "utf8"));
		assert.notEqual(updated.openspec.skills["hiss-propose"].derived, lock.openspec.skills["hiss-propose"].derived);
		assert.equal(updated.openspec.skills["hiss-propose"].base, lock.openspec.skills["hiss-propose"].base);
		const passed = sync("--check");
		assert.equal(passed.status, 0, passed.stderr + passed.stdout);
	});
});
