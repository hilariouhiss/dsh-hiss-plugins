import test from "node:test";
import assert from "node:assert/strict";
import { mainSpec, newCapabilityDelta, runCli, tempProject, writeFiles } from "./helpers.js";

const longPurpose = "Lets users export their data in a portable format they can keep or import elsewhere.";

function project(t, files) {
	const cwd = tempProject(t);
	writeFiles(cwd, {
		"openspec/config.yaml": "schema: spec-driven\nskillsScope: project\n",
		...files,
	});
	return cwd;
}

function changeFiles(delta, metadata = "schema: spec-driven\ncreated: 2026-12-24\n") {
	return {
		"openspec/changes/demo/.openspec.yaml": metadata,
		"openspec/changes/demo/proposal.md": "# Proposal\n",
		"openspec/changes/demo/specs/cap/spec.md": delta,
	};
}

test("validate a clean change exits zero", (t) => {
	const cwd = project(t, changeFiles(newCapabilityDelta(longPurpose)));
	const result = runCli(["validate", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, cwd);
	assert.equal(result.json.items.length, 1);
	assert.equal(result.json.items[0].id, "demo");
	assert.equal(result.json.items[0].type, "change");
	assert.equal(result.json.items[0].valid, true);
	assert.deepEqual(result.json.items[0].issues, []);
	assert.equal(result.json.summary.totals.items, 1);
	assert.equal(result.json.summary.totals.passed, 1);
	assert.equal(result.json.summary.totals.failed, 0);
	const human = runCli(["validate", "demo"], { cwd });
	assert.equal(human.status, 0, human.stderr);
	assert.match(human.stdout, /demo/u);
});

test("validate reports a scenario without an outcome with file, requirement and scenario", (t) => {
	const delta = [
		"# Spec Delta",
		"",
		"## Purpose",
		"",
		longPurpose,
		"",
		"## ADDED Requirements",
		"",
		"### Requirement: Broken behavior",
		"",
		"The system SHALL do something.",
		"",
		"#### Scenario: Missing outcome",
		"",
		"- **WHEN** the user acts",
		"",
	].join("\n");
	const cwd = project(t, changeFiles(delta));
	const result = runCli(["validate", "demo", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.items[0].valid, false);
	const issue = result.json.items[0].issues.find((item) => item.level === "ERROR");
	assert.ok(issue, JSON.stringify(result.json.items[0].issues));
	assert.match(issue.message, /spec\.md/u);
	assert.match(issue.message, /Broken behavior/u);
	assert.match(issue.message, /Missing outcome/u);
	assert.ok(issue.path.includes("spec.md"));
	assert.equal(issue.requirement, "Broken behavior");
	assert.equal(issue.scenario, "Missing outcome");
});

test("validate reports requirements without scenarios or normative wording", (t) => {
	const delta = [
		"# Spec Delta",
		"",
		"## Purpose",
		"",
		longPurpose,
		"",
		"## ADDED Requirements",
		"",
		"### Requirement: No scenario",
		"",
		"The system SHALL do something.",
		"",
		"### Requirement: Weak wording",
		"",
		"The system should probably do something.",
		"",
		"#### Scenario: It happens",
		"",
		"- **WHEN** it runs",
		"- **THEN** it happens",
		"",
	].join("\n");
	const cwd = project(t, changeFiles(delta));
	const result = runCli(["validate", "demo", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	const issues = result.json.items[0].issues.filter((item) => item.level === "ERROR");
	assert.ok(issues.some((issue) => issue.requirement === "No scenario" && /scenario/iu.test(issue.message)));
	assert.ok(issues.some((issue) => issue.requirement === "Weak wording" && /SHALL|MUST/u.test(issue.message)));
});

test("validate rejects unsupported delta section headers", (t) => {
	const delta = [
		"# Spec Delta",
		"",
		"## Purpose",
		"",
		longPurpose,
		"",
		"## CHANGED Requirements",
		"",
		"### Requirement: Something",
		"",
		"The system SHALL do something.",
		"",
		"#### Scenario: It happens",
		"",
		"- **WHEN** it runs",
		"- **THEN** it happens",
		"",
	].join("\n");
	const cwd = project(t, changeFiles(delta));
	const result = runCli(["validate", "demo", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.ok(result.json.items[0].issues.some((issue) => /CHANGED Requirements/u.test(issue.message)));
});

test("validate requires a purpose for a new capability but not for an existing one", (t) => {
	const noPurpose = [
		"# Spec Delta",
		"",
		"## ADDED Requirements",
		"",
		"### Requirement: New behavior",
		"",
		"The system SHALL do something.",
		"",
		"#### Scenario: It happens",
		"",
		"- **WHEN** it runs",
		"- **THEN** it happens",
		"",
	].join("\n");
	const cwd = project(t, changeFiles(noPurpose));
	const missing = runCli(["validate", "demo", "--json"], { cwd });
	assert.notEqual(missing.status, 0);
	assert.ok(missing.json.items[0].issues.some((issue) => /purpose/iu.test(issue.message)));

	const existing = project(t, {
		"openspec/specs/cap/spec.md": mainSpec("cap", longPurpose, [
			{ name: "Existing behavior", text: "The system SHALL do something.", scenarios: [{ name: "It happens", when: "- **WHEN** it runs", then: "- **THEN** it happens" }] },
		]),
		...changeFiles(noPurpose),
	});
	const ok = runCli(["validate", "demo", "--json"], { cwd: existing });
	assert.equal(ok.status, 0, JSON.stringify(ok.json));
});

test("strict validation enforces documented length limits", (t) => {
	const shortPurpose = "Too short.";
	const delta = newCapabilityDelta(shortPurpose).replace(
		"The system SHALL let users export their data as CSV.",
		`The system SHALL let users export their data as CSV. ${"Very long requirement description ".repeat(20)}`,
	);
	const cwd = project(t, changeFiles(delta));
	const normal = runCli(["validate", "demo", "--json"], { cwd });
	assert.equal(normal.status, 0, JSON.stringify(normal.json));
	const strict = runCli(["validate", "demo", "--strict", "--json"], { cwd });
	assert.notEqual(strict.status, 0);
	const issues = strict.json.items[0].issues.filter((item) => item.level === "ERROR");
	assert.ok(issues.some((issue) => /purpose/iu.test(issue.message)));
	assert.ok(issues.some((issue) => /500|long|description/iu.test(issue.message)));
});

test("validate --all and --specs select the right items", (t) => {
	const cwd = project(t, {
		...changeFiles(newCapabilityDelta(longPurpose)),
		"openspec/specs/existing/spec.md": mainSpec("existing", longPurpose, [
			{ name: "Existing behavior", text: "The system SHALL do something.", scenarios: [{ name: "It happens", when: "- **WHEN** it runs", then: "- **THEN** it happens" }] },
		]),
	});
	const specs = runCli(["validate", "--specs", "--json"], { cwd });
	assert.equal(specs.status, 0, specs.stderr);
	assert.deepEqual(specs.json.items.map((item) => [item.id, item.type]), [["existing", "spec"]]);
	const all = runCli(["validate", "--all", "--json"], { cwd });
	assert.equal(all.status, 0, all.stderr);
	assert.deepEqual(all.json.items.map((item) => [item.id, item.type]).sort(), [["demo", "change"], ["existing", "spec"]]);
	const singleSpec = runCli(["validate", "existing", "--json"], { cwd });
	assert.equal(singleSpec.status, 0, singleSpec.stderr);
	assert.equal(singleSpec.json.items[0].type, "spec");
	assert.equal(singleSpec.json.items[0].valid, true);
});

test("validate catches malformed main specs", (t) => {
	const cwd = project(t, {
		"openspec/specs/bad/spec.md": [
			"# bad Specification",
			"",
			"## Purpose",
			"",
			"A purpose long enough for strict validation to accept it without complaint.",
			"",
			"## Requirements",
			"",
			"### Requirement: No outcome",
			"",
			"The system SHALL do something.",
			"",
			"#### Scenario: Missing then",
			"",
			"- **WHEN** it runs",
			"",
		].join("\n"),
	});
	const result = runCli(["validate", "--specs", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	const item = result.json.items[0];
	assert.equal(item.valid, false);
	assert.ok(item.issues.some((issue) => issue.scenario === "Missing then"));
	const strict = runCli(["validate", "--specs", "--strict", "--json"], { cwd });
	assert.notEqual(strict.status, 0);
});

test("validate with no target and a change with zero deltas are errors", (t) => {
	const empty = project(t, {});
	const noTarget = runCli(["validate", "--json"], { cwd: empty });
	assert.notEqual(noTarget.status, 0);
	assert.equal(noTarget.json.ok, false);

	const cwd = project(t, {
		"openspec/changes/demo/.openspec.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
	});
	const zero = runCli(["validate", "demo", "--json"], { cwd });
	assert.notEqual(zero.status, 0);
	assert.equal(zero.json.items[0].valid, false);
	assert.ok(zero.json.items[0].issues.some((issue) => /delta|spec/iu.test(issue.message)));

	writeFiles(cwd, { "openspec/changes/demo/.openspec.yaml": "schema: spec-driven\ncreated: 2026-12-24\nskip_specs: true\n" });
	const skipped = runCli(["validate", "demo", "--json"], { cwd });
	assert.equal(skipped.status, 0, JSON.stringify(skipped.json));
});

test("validate rejects unpaired RENAMED entries", (t) => {
	const delta = [
		"# Spec Delta",
		"",
		"## RENAMED Requirements",
		"",
		"- FROM: `### Requirement: Old name`",
		"",
	].join("\n");
	const cwd = project(t, {
		"openspec/specs/cap/spec.md": mainSpec("cap", longPurpose, [
			{ name: "Old name", text: "The system SHALL work.", scenarios: [{ name: "Works", when: "- **WHEN** it runs", then: "- **THEN** it works" }] },
		]),
		...changeFiles(delta),
	});
	const result = runCli(["validate", "demo", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.ok(result.json.items[0].issues.some((issue) => /RENAMED|TO:/u.test(issue.message)));
});
