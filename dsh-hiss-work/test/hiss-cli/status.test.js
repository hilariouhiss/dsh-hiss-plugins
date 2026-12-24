import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { readFile, runCli, tempProject, writeFiles } from "./helpers.js";

function scaffold(t, metadata = "schema: spec-driven\ncreated: 2026-12-24\n") {
	const cwd = tempProject(t);
	writeFiles(cwd, {
		".hiss/config.yaml": "schema: spec-driven\nskillsScope: project\n",
		".hiss/changes/demo/.hiss.yaml": metadata,
	});
	return cwd;
}

test("status reports blocked artifacts with missing dependencies", (t) => {
	const cwd = scaffold(t);
	const result = runCli(["status", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	const status = result.json;
	assert.equal(status.changeName, "demo");
	assert.equal(status.schemaName, "spec-driven");
	assert.equal(status.changeRoot, join(cwd, ".hiss", "changes", "demo"));
	assert.equal(status.planningHome.kind, "repo");
	assert.equal(status.planningHome.root, cwd);
	assert.equal(status.planningHome.changesDir, join(cwd, ".hiss", "changes"));
	assert.equal(status.planningHome.defaultSchema, "spec-driven");
	assert.deepEqual(status.applyRequires, ["tasks"]);
	assert.equal(status.root.path, cwd);
	assert.equal(status.root.source, "nearest");
	for (const id of ["proposal", "specs", "design", "tasks"]) {
		assert.ok(status.artifactPaths[id], `artifactPaths.${id}`);
		assert.equal(status.artifactPaths[id].outputPath, id === "specs" ? "specs/**/*.md" : `${id}.md`);
		assert.ok(status.artifactPaths[id].resolvedOutputPath.startsWith(status.changeRoot));
		assert.ok(Array.isArray(status.artifactPaths[id].existingOutputPaths));
	}
	const byId = Object.fromEntries(status.artifacts.map((artifact) => [artifact.id, artifact]));
	assert.deepEqual(byId.proposal, { id: "proposal", outputPath: "proposal.md", status: "ready", requires: [], missingDeps: [] });
	assert.equal(byId.specs.status, "blocked");
	assert.deepEqual(byId.specs.requires, ["proposal"]);
	assert.deepEqual(byId.specs.missingDeps, ["proposal"]);
	assert.equal(byId.design.status, "blocked");
	assert.deepEqual(byId.design.missingDeps, ["proposal"]);
	assert.equal(byId.tasks.status, "blocked");
	assert.deepEqual(byId.tasks.requires, ["specs", "design"]);
	assert.deepEqual(byId.tasks.missingDeps, ["specs", "design"]);
	assert.equal(status.isPlanningComplete, false);
	assert.match(status.nextSteps[0], /hiss-cli instructions/u);
	assert.ok(!status.nextSteps[0].includes("openspec"));
});

test("status marks artifacts ready once their dependencies exist", (t) => {
	const cwd = scaffold(t);
	writeFiles(cwd, { ".hiss/changes/demo/proposal.md": "# Proposal\n" });
	let result = runCli(["status", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	let byId = Object.fromEntries(result.json.artifacts.map((artifact) => [artifact.id, artifact]));
	assert.equal(byId.proposal.status, "done");
	assert.equal(byId.specs.status, "ready");
	assert.deepEqual(byId.specs.missingDeps, []);
	assert.equal(byId.design.status, "ready");
	assert.equal(byId.tasks.status, "blocked");
	assert.deepEqual(byId.tasks.missingDeps, ["specs", "design"]);

	writeFiles(cwd, {
		".hiss/changes/demo/specs/cap/spec.md": "# Spec Delta\n",
		".hiss/changes/demo/design.md": "# Design\n",
		".hiss/changes/demo/tasks.md": "# Tasks\n\n- [ ] 1.1 Do it\n",
	});
	result = runCli(["status", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	byId = Object.fromEntries(result.json.artifacts.map((artifact) => [artifact.id, artifact]));
	for (const id of ["proposal", "specs", "design", "tasks"]) assert.equal(byId[id].status, "done");
	assert.equal(result.json.isPlanningComplete, true);
	assert.equal(result.json.isComplete, true);
});

test("skip_specs reports specs skipped and does not block tasks", (t) => {
	const cwd = scaffold(t, "schema: spec-driven\ncreated: 2026-12-24\nskip_specs: true\n");
	writeFiles(cwd, {
		".hiss/changes/demo/proposal.md": "# Proposal\n",
		".hiss/changes/demo/design.md": "# Design\n",
	});
	let result = runCli(["status", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	let byId = Object.fromEntries(result.json.artifacts.map((artifact) => [artifact.id, artifact]));
	assert.equal(byId.specs.status, "skipped");
	assert.equal(byId.tasks.status, "ready");
	writeFiles(cwd, { ".hiss/changes/demo/tasks.md": "# Tasks\n" });
	result = runCli(["status", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.isPlanningComplete, true);
});

test("status errors on an unknown change and on an unsupported schema", (t) => {
	const cwd = scaffold(t);
	let result = runCli(["status", "--change", "missing", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
	assert.equal(typeof result.json.error.code, "string");
	assert.match(result.json.error.recovery, /hiss-cli list --json/u);

	writeFiles(cwd, { ".hiss/changes/demo/.hiss.yaml": "schema: mystery\n" });
	result = runCli(["status", "--change", "demo", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
	assert.match(result.json.error.message, /\.hiss\.yaml/u);
	assert.match(result.json.error.message, /mystery/u);
	assert.match(result.json.error.message, /schema/u);
});

test("status requires --change", (t) => {
	const cwd = scaffold(t);
	const result = runCli(["status", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
});

test("reading status does not modify the tree", (t) => {
	const cwd = scaffold(t);
	const config = readFile(cwd, ".hiss/config.yaml");
	const meta = readFile(cwd, ".hiss/changes/demo/.hiss.yaml");
	runCli(["status", "--change", "demo", "--json"], { cwd });
	assert.equal(readFile(cwd, ".hiss/config.yaml"), config);
	assert.equal(readFile(cwd, ".hiss/changes/demo/.hiss.yaml"), meta);
});
