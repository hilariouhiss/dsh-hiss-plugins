import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { runCli, tempProject, writeFiles } from "./helpers.js";

function scaffold(t, options = {}) {
	const cwd = tempProject(t);
	writeFiles(cwd, {
		".hiss/config.yaml": [
			"schema: spec-driven",
			"skillsScope: project",
			"context: |",
			"  Write all artifacts in English.",
			"rules:",
			"  proposal:",
			"    - Keep proposals short",
			"  tasks:",
			"    - Every task states how to verify it",
			"operations:",
			"  apply:",
			"    guidance:",
			"      - Keep test summaries concise",
			"",
		].join("\n"),
		".hiss/changes/demo/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
		...(options.files ?? {}),
	});
	return cwd;
}

const proposal = "# Proposal\n\n## Why\n\nA reason.\n";

test("instructions for each artifact carry template, rules, context, path, dependencies and unlocks", (t) => {
	const cwd = scaffold(t, {
		files: {
			".hiss/changes/demo/proposal.md": proposal,
			".hiss/changes/demo/specs/cap/spec.md": "# Spec Delta\n",
			".hiss/changes/demo/design.md": "# Design\n",
		},
	});
	const cases = [
		["proposal", ["specs", "design"], []],
		["specs", ["tasks"], ["proposal"]],
		["design", ["tasks"], ["proposal"]],
		["tasks", [], ["specs", "design"]],
	];
	for (const [artifactId, unlocks, dependencyIds] of cases) {
		const result = runCli(["instructions", artifactId, "--change", "demo", "--json"], { cwd });
		assert.equal(result.status, 0, `${artifactId}: ${result.stderr}`);
		const answer = result.json;
		assert.equal(answer.changeName, "demo");
		assert.equal(answer.artifactId, artifactId);
		assert.equal(answer.schemaName, "spec-driven");
		assert.equal(answer.planningHome.root, cwd);
		assert.equal(answer.changeDir, join(cwd, ".hiss", "changes", "demo"));
		assert.equal(answer.outputPath, artifactId === "specs" ? "specs/**/*.md" : `${artifactId}.md`);
		assert.ok(answer.resolvedOutputPath.startsWith(answer.changeDir));
		assert.equal(typeof answer.template, "string");
		assert.ok(answer.template.length > 0, `${artifactId} template`);
		assert.equal(typeof answer.instruction, "string");
		assert.ok(answer.instruction.length > 0, `${artifactId} instruction`);
		assert.equal(answer.context, "Write all artifacts in English.");
		assert.deepEqual(answer.unlocks, unlocks);
		assert.deepEqual(answer.dependencies.map((dep) => dep.id), dependencyIds);
		for (const dep of answer.dependencies) {
			assert.equal(typeof dep.done, "boolean");
			assert.equal(typeof dep.path, "string");
			assert.equal(typeof dep.description, "string");
		}
		assert.ok(Array.isArray(answer.rules));
		assert.equal(answer.root.path, cwd);
	}
	const proposalResult = runCli(["instructions", "proposal", "--change", "demo", "--json"], { cwd });
	assert.deepEqual(proposalResult.json.rules, ["Keep proposals short"]);
	assert.match(proposalResult.json.template, /## Why/u);
	assert.match(proposalResult.json.instruction, /hiss-cli list --specs/u);
	assert.match(proposalResult.json.instruction, /\.hiss\.yaml/u);
	assert.ok(!proposalResult.json.instruction.includes("openspec"));
	assert.deepEqual(proposalResult.json.dependencies, []);
	const tasksResult = runCli(["instructions", "tasks", "--change", "demo", "--json"], { cwd });
	assert.deepEqual(tasksResult.json.rules, ["Every task states how to verify it"]);
	assert.match(tasksResult.json.template, /- \[ \]/u);
	assert.deepEqual(tasksResult.json.dependencies.map((dep) => dep.done), [true, true]);
	const specsResult = runCli(["instructions", "specs", "--change", "demo", "--json"], { cwd });
	assert.match(specsResult.json.instruction, /ADDED/u);
	assert.match(specsResult.json.instruction, /hiss-cli list --specs/u);
	assert.match(specsResult.json.instruction, /\.hiss\/specs\//u);
	assert.match(specsResult.json.instruction, /hiss-cli validate <change-name>/u);
	assert.ok(!specsResult.json.instruction.includes("openspec"));
	assert.match(specsResult.json.template, /## Purpose/u);
	const designResult = runCli(["instructions", "design", "--change", "demo", "--json"], { cwd });
	assert.match(designResult.json.instruction, /only if/u);
});

test("an unknown artifact errors with recovery naming valid artifacts", (t) => {
	const cwd = scaffold(t);
	const result = runCli(["instructions", "nonsense", "--change", "demo", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
	assert.match(result.json.error.message, /nonsense/u);
	for (const id of ["proposal", "specs", "design", "tasks"]) {
		assert.ok(result.json.error.recovery.includes(id), `recovery should name ${id}`);
	}
});

test("instructions create is a project check that needs no change", (t) => {
	const cwd = scaffold(t);
	const result = runCli(["instructions", "create", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, cwd);
	assert.equal(result.json.schemaName, "spec-driven");
	assert.equal(result.json.context, "Write all artifacts in English.");
	assert.match(result.json.instruction, /hiss-cli new change/u);
	assert.match(result.json.instruction, /\.hiss\/changes\/<name>\/\.hiss\.yaml/u);
	assert.match(result.json.instruction, /hiss-cli instructions <artifact>/u);
	assert.match(result.json.instruction, /hiss-cli validate <name>/u);
	assert.ok(!result.json.instruction.includes("openspec"));
	assert.ok(Array.isArray(result.json.rules));

	const empty = tempProject(t);
	const missing = runCli(["instructions", "create", "--json"], { cwd: empty });
	assert.notEqual(missing.status, 0);
	assert.equal(missing.json.error.code, "no_hiss_root");
});

test("instructions apply reports progress and task state", (t) => {
	const cwd = scaffold(t, {
		files: {
			".hiss/changes/demo/proposal.md": proposal,
			".hiss/changes/demo/specs/cap/spec.md": "# Spec Delta\n",
			".hiss/changes/demo/design.md": "# Design\n",
			".hiss/changes/demo/tasks.md": "# Tasks\n\n## 1. Build\n\n- [x] 1.1 Done task\n- [ ] 1.2 Pending task\n",
		},
	});
	const result = runCli(["instructions", "apply", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	const answer = result.json;
	assert.equal(answer.changeName, "demo");
	assert.equal(answer.changeDir, join(cwd, ".hiss", "changes", "demo"));
	assert.equal(answer.schemaName, "spec-driven");
	assert.deepEqual(answer.progress, { total: 2, complete: 1, remaining: 1 });
	assert.equal(answer.tasks.length, 2);
	assert.equal(answer.tasks[0].done, true);
	assert.equal(answer.tasks[1].done, false);
	assert.match(answer.tasks[1].description, /Pending task/u);
	assert.equal(answer.taskTrackingConfigured, true);
	assert.equal(answer.state, "ready");
	assert.equal(typeof answer.instruction, "string");
	assert.equal(answer.context, "Write all artifacts in English.");
	assert.ok(Array.isArray(answer.operationGuidance));
	assert.deepEqual(answer.operationGuidance, ["Keep test summaries concise"]);
	assert.ok(Array.isArray(answer.contextFiles.tasks));
	assert.ok(answer.contextFiles.tasks[0].endsWith("tasks.md"));
	assert.equal(answer.root.path, cwd);
});

test("instructions apply is blocked when required artifacts are missing", (t) => {
	const cwd = scaffold(t, { files: { ".hiss/changes/demo/proposal.md": proposal } });
	const result = runCli(["instructions", "apply", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.state, "blocked");
	assert.match(result.json.instruction, /tasks/u);
});

test("instructions archive describes the archive inputs", (t) => {
	const cwd = scaffold(t, {
		files: {
			".hiss/changes/demo/proposal.md": proposal,
			".hiss/changes/demo/specs/cap/spec.md": "# Spec Delta\n",
			".hiss/changes/demo/design.md": "# Design\n",
			".hiss/changes/demo/tasks.md": "# Tasks\n\n- [x] 1.1 Done task\n",
		},
	});
	const result = runCli(["instructions", "archive", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.changeName, "demo");
	assert.equal(result.json.schemaName, "spec-driven");
	assert.equal(result.json.context, "Write all artifacts in English.");
	assert.match(result.json.instruction, /archive/u);
	assert.match(result.json.instruction, /hiss-cli archive <name>/u);
	assert.match(result.json.instruction, /\.hiss\/specs\//u);
	assert.match(result.json.instruction, /\.hiss\/changes\/archive\/<YYYY-MM-DD>-<name>\//u);
	assert.ok(!result.json.instruction.includes("openspec"));
	assert.ok(Array.isArray(result.json.dependencies));
	assert.equal(result.json.root.path, cwd);
});

test("artifact instructions require --change", (t) => {
	const cwd = scaffold(t);
	const result = runCli(["instructions", "proposal", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
});
