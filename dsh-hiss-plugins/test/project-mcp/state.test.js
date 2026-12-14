import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { emptyState, normalizeState, withTool, withServer, readState, writeState, statePath } from "../../lib/project-mcp/state.js";

test("normalizeState drops unknown shapes", () => {
	assert.deepEqual(normalizeState(null), { workspaces: {} });
	assert.deepEqual(normalizeState({ workspaces: { proj: { disabledTools: "x", extra: 1 } } }), {
		workspaces: { proj: { disabledTools: [], disabledServers: [] } },
	});
});

test("toggling a tool off then on round-trips per workspace", () => {
	const off = withTool(emptyState(), "proj", "mcp__a__t", false);
	assert.deepEqual(off.workspaces[resolve("proj")].disabledTools, ["mcp__a__t"], "the switch is recorded under the resolved directory");
	assert.equal(off.workspaces[resolve("other")], undefined, "another directory is untouched");
	const on = withTool(off, "proj", "mcp__a__t", true);
	assert.deepEqual(on.workspaces[resolve("proj")].disabledTools, []);
	assert.deepEqual(off.workspaces[resolve("proj")].disabledTools, ["mcp__a__t"], "the input is never mutated");
});

test("servers toggle like tools", () => {
	const off = withServer(emptyState(), "proj", "matlab", false);
	assert.deepEqual(off.workspaces[resolve("proj")].disabledServers, ["matlab"]);
	const on = withServer(off, "proj", "matlab", true);
	assert.deepEqual(on.workspaces[resolve("proj")].disabledServers, []);
});

test("readState falls back to empty on a corrupt or missing file", async () => {
	const dir = mkdtempSync(join(tmpdir(), "hiss-state-"));
	const path = join(dir, "state.json");
	assert.deepEqual(await readState(path), emptyState(), "missing file");
	writeFileSync(path, "{not json");
	assert.deepEqual(await readState(path), emptyState(), "corrupt file");
	rmSync(dir, { recursive: true, force: true });
});

test("writeState then readState round-trips atomically", async () => {
	const dir = mkdtempSync(join(tmpdir(), "hiss-state-"));
	const path = join(dir, "nested", "state.json");
	const state = withServer(emptyState(), "proj", "matlab", false);
	await writeState(path, state);
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), state);
	assert.deepEqual(await readState(path), state);
	const home = join(tmpdir(), "home");
	assert.equal(statePath(home), join(home, ".dsh", "hiss-mcp.json"));
	rmSync(dir, { recursive: true, force: true });
});