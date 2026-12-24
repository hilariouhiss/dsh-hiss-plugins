import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { mainSpec, newCapabilityDelta, runCli, tempProject, writeFiles } from "./helpers.js";

function fixture(t) {
	const cwd = tempProject(t);
	writeFiles(cwd, {
		"openspec/config.yaml": "schema: spec-driven\nskillsScope: project\n# project context lives here\n",
		"openspec/specs/plugin-rules/spec.md": mainSpec("plugin-rules", "Provide plugin-owned global and project rules that users edit in the GUI and are injected into every session.", [
			{
				name: "Rules are injected",
				text: "The plugin SHALL inject the global rule into the system prompt.",
				scenarios: [
					{ name: "Global rule applies", when: "- **WHEN** a session starts", then: "- **THEN** the global rule is included" },
					{ name: "Empty rule", when: "- **WHEN** no rule is stored", then: "- **THEN** no rule text is added" },
				],
			},
			{
				name: "Rules are stored",
				text: "The plugin SHALL keep one rule text per scope.",
				scenarios: [{ name: "Save a rule", when: "- **WHEN** the user saves a rule", then: "- **THEN** the rule persists" }],
			},
		]),
		"openspec/changes/demo-a/.openspec.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
		"openspec/changes/demo-a/proposal.md": "# Proposal\n\n## Why\n\nDemo reason.\n",
		"openspec/changes/demo-a/design.md": "# Design\n",
		"openspec/changes/demo-a/tasks.md": "# Tasks\n\n## 1. Build\n\n- [x] 1.1 Done\n- [ ] 1.2 Pending\n- [ ] 1.3 Pending\n",
		"openspec/changes/demo-a/specs/export/spec.md": newCapabilityDelta("Lets users export their data in a portable format they can keep or import elsewhere."),
		"openspec/changes/demo-b/.openspec.yaml": "schema: spec-driven\ncreated: 2026-12-23\n",
		"openspec/changes/demo-b/tasks.md": "# Tasks\n\n- [x] 1.1 Only task\n",
		"openspec/changes/archive/2026-12-14-old/.openspec.yaml": "schema: spec-driven\ncreated: 2026-12-14\n",
		"openspec/changes/archive/2026-12-14-old/tasks.md": "# Tasks\n",
	});
	return cwd;
}

test("context reports the root and project configuration without writing", (t) => {
	const cwd = fixture(t);
	const result = runCli(["context", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, cwd);
	assert.equal(result.json.root.source, "nearest");
	assert.equal(result.json.planningHome.root, cwd);
	assert.equal(result.json.schemaName, "spec-driven");
	assert.deepEqual(result.json.members, []);
	assert.equal(result.json.skillsScope, "project");
	const human = runCli(["context"], { cwd });
	assert.equal(human.status, 0, human.stderr);
	assert.ok(human.stdout.includes(cwd));
});

test("list reports active changes with task progress and status", (t) => {
	const cwd = fixture(t);
	const result = runCli(["list", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, cwd);
	const names = result.json.changes.map((change) => change.name);
	assert.deepEqual(names.sort(), ["demo-a", "demo-b"]);
	const a = result.json.changes.find((change) => change.name === "demo-a");
	assert.equal(a.completedTasks, 1);
	assert.equal(a.totalTasks, 3);
	assert.equal(a.status, "in-progress");
	assert.ok(!Number.isNaN(Date.parse(a.lastModified)));
	const b = result.json.changes.find((change) => change.name === "demo-b");
	assert.equal(b.completedTasks, 1);
	assert.equal(b.totalTasks, 1);
	assert.equal(b.status, "complete");
	const human = runCli(["list"], { cwd });
	assert.equal(human.status, 0, human.stderr);
	assert.ok(human.stdout.includes("demo-a"));
	assert.ok(!human.stdout.includes("2026-12-14-old"));
});

test("list --specs reports main capabilities and requirement counts", (t) => {
	const cwd = fixture(t);
	const result = runCli(["list", "--specs", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, cwd);
	assert.deepEqual(result.json.specs, [{ id: "plugin-rules", requirementCount: 2 }]);
	const human = runCli(["list", "--specs"], { cwd });
	assert.equal(human.status, 0, human.stderr);
	assert.ok(human.stdout.includes("plugin-rules"));
});

test("show a spec with and without scenarios", (t) => {
	const cwd = fixture(t);
	const full = runCli(["show", "plugin-rules", "--type", "spec", "--json"], { cwd });
	assert.equal(full.status, 0, full.stderr);
	const spec = full.json;
	assert.equal(spec.id, "plugin-rules");
	assert.equal(spec.title, "plugin-rules");
	assert.equal(spec.overview, "Provide plugin-owned global and project rules that users edit in the GUI and are injected into every session.");
	assert.equal(spec.requirementCount, 2);
	assert.equal(spec.requirements[0].name, "Rules are injected");
	assert.equal(spec.requirements[0].text, "The plugin SHALL inject the global rule into the system prompt.");
	assert.equal(spec.requirements[0].scenarios.length, 2);
	assert.equal(spec.requirements[0].scenarios[0].name, "Global rule applies");
	assert.match(spec.requirements[0].scenarios[0].rawText, /\*\*WHEN\*\* a session starts/u);
	assert.match(spec.requirements[0].scenarios[0].rawText, /\*\*THEN\*\* the global rule is included/u);
	assert.deepEqual(spec.metadata, { version: "1.0.0", format: "openspec" });
	assert.equal(spec.root.path, cwd);

	const filtered = runCli(["show", "plugin-rules", "--type", "spec", "--no-scenarios", "--json"], { cwd });
	assert.equal(filtered.status, 0, filtered.stderr);
	assert.deepEqual(filtered.json.requirements[0].scenarios, []);
	assert.equal(filtered.json.requirements[0].text, spec.requirements[0].text);

	const inferred = runCli(["show", "plugin-rules", "--json"], { cwd });
	assert.equal(inferred.status, 0, inferred.stderr);
	assert.equal(inferred.json.id, "plugin-rules");
});

test("show a change with deltas and render human output", (t) => {
	const cwd = fixture(t);
	const result = runCli(["show", "demo-a", "--type", "change", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	const change = result.json;
	assert.equal(change.id, "demo-a");
	assert.equal(change.title, "demo-a");
	assert.equal(change.deltaCount, 1);
	assert.equal(change.deltas[0].spec, "export");
	assert.equal(change.deltas[0].operation, "ADDED");
	assert.equal(change.deltas[0].requirement.name, "Export data");
	assert.equal(change.deltas[0].requirement.text, "The system SHALL let users export their data as CSV.");
	assert.equal(change.deltas[0].requirement.scenarios[0].name, "Successful export");
	assert.equal(change.root.path, cwd);

	const human = runCli(["show", "demo-a", "--type", "change"], { cwd });
	assert.equal(human.status, 0, human.stderr);
	assert.match(human.stdout, /Demo reason/u);

	const filtered = runCli(["show", "demo-a", "--type", "change", "--no-scenarios", "--json"], { cwd });
	assert.equal(filtered.status, 0, filtered.stderr);
	assert.deepEqual(filtered.json.deltas[0].requirement.scenarios, []);
});

test("show rejects unknown items and invalid --type", (t) => {
	const cwd = fixture(t);
	const missing = runCli(["show", "nope", "--json"], { cwd });
	assert.notEqual(missing.status, 0);
	assert.equal(missing.json.ok, false);
	assert.equal(typeof missing.json.error.code, "string");
	const wrongType = runCli(["show", "plugin-rules", "--type", "change", "--json"], { cwd });
	assert.notEqual(wrongType.status, 0);
	assert.equal(wrongType.json.ok, false);
	const badType = runCli(["show", "plugin-rules", "--type", "other", "--json"], { cwd });
	assert.notEqual(badType.status, 0);
	assert.equal(badType.json.ok, false);
});
