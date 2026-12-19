import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { INIT_COMMANDS, initGuidance, planInits, projectRootOf } from "../../lib/setup/plan.js";

/** A probe over a fixed set of existing paths. */
function probe(paths) {
	const files = new Set(paths);
	return (path) => files.has(path);
}

test("the project root is the nearest ancestor with a .git marker", () => {
	const cwd = resolve("/repo/src/deep");
	const exists = probe([resolve("/repo/.git")]);
	assert.equal(projectRootOf(cwd, exists), resolve("/repo"));
});

test("a directory without a .git marker is its own root", () => {
	const cwd = resolve("/loose/src");
	assert.equal(projectRootOf(cwd, probe([])), cwd);
});

test("always mode plans both bundled commands when the artifacts are missing", () => {
	const root = resolve("/repo");
	const plans = planInits({
		cwd: resolve("/repo/src"),
		settings: { initMode: "always" },
		exists: probe([resolve("/repo/.git")]),
	});
	assert.deepEqual(plans, [
		{ key: "openspec", root, command: INIT_COMMANDS.openspec },
		{ key: "codegraph", root, command: INIT_COMMANDS.codegraph },
	]);
});

test("an existing artifact suppresses its run", () => {
	const root = resolve("/repo");
	const exists = probe([resolve("/repo/.git"), resolve("/repo/openspec")]);
	const plans = planInits({
		cwd: resolve("/repo/src"),
		settings: { initMode: "always" },
		exists,
	});
	assert.deepEqual(plans, [{ key: "codegraph", root, command: INIT_COMMANDS.codegraph }]);
});

test("smart and off modes plan no background runs", () => {
	for (const initMode of ["smart", "off"]) {
		const plans = planInits({
			cwd: resolve("/repo"),
			settings: { initMode },
			exists: probe([resolve("/repo/.git")]),
		});
		assert.deepEqual(plans, [], `${initMode} starts nothing`);
	}
	assert.deepEqual(planInits({ cwd: resolve("/repo"), settings: undefined, exists: probe([]) }), []);
	assert.deepEqual(planInits({ cwd: resolve("/repo"), settings: { autoInitOpenspec: true, autoInitCodegraph: true }, exists: probe([]) }), [], "raw legacy switches are not a mode");
});

test("always guidance leaves initialization to the host", () => {
	const text = initGuidance({ mode: "always", workflowActive: true });
	assert.match(text, /Project initialization mode: always/u);
	assert.match(text, /background/u);
	assert.match(text, /Do not initiate project initialization yourself/u);
	assert.equal(text.includes(INIT_COMMANDS.codegraph), false);
	assert.equal(text.includes(INIT_COMMANDS.openspec), false);
});

test("smart guidance grants independent decisions and the exact bundled commands", () => {
	const text = initGuidance({ mode: "smart", workflowActive: true });
	assert.match(text, /Project initialization mode: smart/u);
	assert.match(text, /standing permission/u);
	assert.match(text, /decide separately/u);
	assert.match(text, /Do not ask for additional confirmation/u);
	assert.match(text, /overrides generic instructions to ask before initializing/u);
	assert.match(text, /never initialize an existing artifact/u);
	assert.match(text, /\.codegraph/u);
	assert.match(text, /structural code exploration/u);
	assert.match(text, /trivial tasks.*skip both/us);
	assert.match(text, /openspec/u);
	assert.match(text, /Direct and Focused tasks must not initialize OpenSpec/u);
	assert.match(text, /normal shell/u);
	assert.match(text, /project root/u);
	assert.ok(text.includes(INIT_COMMANDS.codegraph), "the bundled CodeGraph command is exact");
	assert.ok(text.includes(INIT_COMMANDS.openspec), "the bundled OpenSpec command is exact");
});

test("smart guidance respects sandbox and failure boundaries", () => {
	const text = initGuidance({ mode: "smart", workflowActive: true });
	assert.match(text, /read-only/u);
	assert.match(text, /bypass the sandbox/u);
	assert.match(text, /Never install or upgrade a global CLI/u);
	assert.match(text, /download another runtime/u);
	assert.match(text, /nonzero exit, timeout, or abort/u);
	assert.match(text, /report it, continue/u);
	assert.match(text, /do not retry that initialization for the same task unless the user asks/u);
});

test("smart guidance withholds OpenSpec permission while the workflow row is inactive", () => {
	const text = initGuidance({ mode: "smart", workflowActive: false });
	assert.match(text, /Project initialization mode: smart/u);
	assert.match(text, /workflow row is inactive/u);
	assert.match(text, /OpenSpec initialization is not authorized/u);
	assert.ok(text.includes(INIT_COMMANDS.codegraph));
	assert.equal(text.includes(INIT_COMMANDS.openspec), false);
});

test("off guidance permits initialization only after an explicit user request", () => {
	for (const mode of ["off", "unknown"]) {
		const text = initGuidance({ mode, workflowActive: true });
		assert.match(text, /Project initialization mode: off/u);
		assert.match(text, /Do not initialize CodeGraph or OpenSpec on your own/u);
		assert.match(text, /only when the user explicitly requests/u);
		assert.match(text, /Never install or upgrade a global CLI/u);
		assert.equal(text.includes(INIT_COMMANDS.codegraph), false);
		assert.equal(text.includes(INIT_COMMANDS.openspec), false);
	}
});
