import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { settingsPath } from "../../lib/setup/settings.js";
import {
	agentsMdStatePath,
	defaultStatePath,
	readState,
	writeState,
} from "../../lib/agents-md/state.js";

const dirs = [];
function workspace() {
	const dir = mkdtempSync(join(tmpdir(), "hiss-agents-md-state-"));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

test("the state path lives under the harness home next to settings", () => {
	const home = workspace();
	const expected = join(dirname(settingsPath(home)), "hiss-work", "agents-md.json");
	assert.equal(agentsMdStatePath(home), expected);
	assert.ok(agentsMdStatePath(home).startsWith(home));
	assert.equal(agentsMdStatePath(home).split(/[\\/]/u).slice(-2).join("/"), "hiss-work/agents-md.json");
	assert.equal(defaultStatePath(), agentsMdStatePath(homedir()));
});

test("readState returns an empty object for missing files", async () => {
	const root = workspace();
	assert.deepEqual(await readState(join(root, "missing.json")), {});
	assert.deepEqual(await readState(join(root, "missing-dir", "agents-md.json")), {});
});

test("readState tolerates corrupt and non-object JSON", async () => {
	const root = workspace();
	for (const content of ["{not json", "", "null", "[]", "true", "42", "\"text\"", "[{\"a\":1}]"]) {
		const path = join(root, "state.json");
		writeFileSync(path, content);
		assert.deepEqual(await readState(path), {}, `${JSON.stringify(content)} reads as empty`);
	}
});

test("readState returns a stored object with every entry intact", async () => {
	const root = workspace();
	const path = join(root, "agents-md.json");
	const state = {
		[join(root, "project")]: { fingerprint: "abc", agentsHash: null, status: "pending", attempts: 1, queuedAt: 1700000000000 },
		[join(root, "done")]: { fingerprint: "def", agentsHash: "123", status: "done", attempts: 2, queuedAt: 1700000000001 },
	};
	await writeState(path, state);
	assert.deepEqual(await readState(path), state);
});

test("writeState creates the directory, writes pretty JSON and round-trips", async () => {
	const root = workspace();
	const path = join(root, "deep", "nested", "agents-md.json");
	const state = { "/project": { fingerprint: "f", agentsHash: null, status: "pending", attempts: 1, queuedAt: 5 } };
	await writeState(path, state);
	assert.equal(readFileSync(path, "utf8"), `${JSON.stringify(state, null, 2)}\n`);
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), state);
	assert.deepEqual(await readState(path), state);
});

test("writeState replaces an existing file and leaves no temporary file", async () => {
	const root = workspace();
	const path = join(root, "agents-md.json");
	writeFileSync(path, "old content that is much longer than the new one\n".repeat(10));
	await writeState(path, { a: { fingerprint: "new", status: "done" } });
	assert.deepEqual(await readState(path), { a: { fingerprint: "new", status: "done" } });
	const names = readdirSync(dirname(path));
	assert.deepEqual(names, ["agents-md.json"]);
});

test("writeState cleans up its temporary file when the rename fails", async () => {
	const root = workspace();
	const path = join(root, "blocked");
	mkdirSync(path);
	await assert.rejects(writeState(path, { a: 1 }));
	assert.deepEqual(readdirSync(root), ["blocked"]);
	assert.ok(existsSync(path));
});
