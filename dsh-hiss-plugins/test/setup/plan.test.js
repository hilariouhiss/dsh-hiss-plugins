import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { INIT_COMMANDS, planInits, projectRootOf } from "../../lib/setup/plan.js";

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

test("both switches plan their command when the artifacts are missing", () => {
	const root = resolve("/repo");
	const plans = planInits({
		cwd: resolve("/repo/src"),
		settings: { autoInitOpenspec: true, autoInitCodegraph: true },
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
		settings: { autoInitOpenspec: true, autoInitCodegraph: true },
		exists,
	});
	assert.deepEqual(plans, [{ key: "codegraph", root, command: INIT_COMMANDS.codegraph }]);
});

test("a switched-off setting plans nothing", () => {
	const plans = planInits({
		cwd: resolve("/repo"),
		settings: { autoInitOpenspec: false, autoInitCodegraph: false },
		exists: probe([resolve("/repo/.git")]),
	});
	assert.deepEqual(plans, []);
});

test("a single switch plans only its own run", () => {
	const plans = planInits({
		cwd: resolve("/repo"),
		settings: { autoInitOpenspec: false, autoInitCodegraph: true },
		exists: probe([resolve("/repo/.git")]),
	});
	assert.deepEqual(plans, [{ key: "codegraph", root: resolve("/repo"), command: INIT_COMMANDS.codegraph }]);
});
