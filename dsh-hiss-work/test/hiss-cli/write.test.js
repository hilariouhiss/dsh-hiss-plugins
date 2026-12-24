import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { mainSpec, newCapabilityDelta, readFile, runCli, tempProject, today, writeFiles } from "./helpers.js";

test("init creates the .hiss layout and is idempotent", (t) => {
	const cwd = tempProject(t);
	const first = runCli(["init", "--json"], { cwd });
	assert.equal(first.status, 0, first.stderr);
	assert.equal(first.json.root.path, cwd);
	assert.equal(first.json.initialized, true);
	assert.equal(first.json.alreadyInitialized, false);
	assert.deepEqual(first.json.created, [".hiss/config.yaml", ".hiss/.gitignore"]);
	assert.match(readFile(cwd, ".hiss/config.yaml"), /schema:\s*spec-driven/u);
	assert.match(readFile(cwd, ".hiss/config.yaml"), /skillsScope:\s*project/u);
	assert.ok(existsSync(join(cwd, ".hiss", "specs")));
	assert.ok(existsSync(join(cwd, ".hiss", "changes")));
	assert.ok(existsSync(join(cwd, ".hiss", "changes", "archive")));
	assert.equal(readFile(cwd, ".hiss/.gitignore"), "*\n");
	assert.equal(existsSync(join(cwd, ".gitignore")), false, "the project root .gitignore is never created");
	assert.equal(existsSync(join(cwd, "openspec")), false, "init never creates the former openspec/ directory");

	const config = readFile(cwd, ".hiss/config.yaml");
	const second = runCli(["init", "--json"], { cwd });
	assert.equal(second.status, 0, second.stderr);
	assert.equal(second.json.initialized, false);
	assert.equal(second.json.alreadyInitialized, true);
	assert.deepEqual(second.json.created, []);
	assert.equal(readFile(cwd, ".hiss/config.yaml"), config);
	assert.equal(readFile(cwd, ".hiss/.gitignore"), "*\n");
});

test("init never touches an existing project root .gitignore", (t) => {
	const cwd = tempProject(t);
	writeFiles(cwd, { ".gitignore": "node_modules/\n" });
	const result = runCli(["init", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(readFile(cwd, ".gitignore"), "node_modules/\n");
	assert.equal(readFile(cwd, ".hiss/.gitignore"), "*\n");
	assert.deepEqual(result.json.created, [".hiss/config.yaml", ".hiss/.gitignore"]);
});

test("init preserves a pre-existing .hiss/.gitignore and only lists what it created", (t) => {
	const cwd = tempProject(t);
	writeFiles(cwd, { ".hiss/.gitignore": "custom\n" });
	const result = runCli(["init", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.initialized, true);
	assert.equal(result.json.alreadyInitialized, false);
	assert.deepEqual(result.json.created, [".hiss/config.yaml"]);
	assert.equal(readFile(cwd, ".hiss/.gitignore"), "custom\n");
	assert.match(readFile(cwd, ".hiss/config.yaml"), /schema:\s*spec-driven/u);
});

test("init does not overwrite existing .hiss files", (t) => {
	const cwd = tempProject(t);
	writeFiles(cwd, { ".hiss/config.yaml": "schema: spec-driven\n# custom\n", ".hiss/specs/cap/spec.md": "# keep\n" });
	const result = runCli(["init", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.alreadyInitialized, true);
	assert.equal(result.json.initialized, false);
	assert.deepEqual(result.json.created, []);
	assert.equal(readFile(cwd, ".hiss/config.yaml"), "schema: spec-driven\n# custom\n");
	assert.equal(readFile(cwd, ".hiss/specs/cap/spec.md"), "# keep\n");
	assert.equal(existsSync(join(cwd, ".hiss", ".gitignore")), false, "an already-initialized root writes nothing");
});

test("re-init on an already-initialized root leaves every file untouched", (t) => {
	const cwd = tempProject(t);
	writeFiles(cwd, { ".hiss/config.yaml": "schema: spec-driven\n# custom\n", ".hiss/.gitignore": "custom\n" });
	const before = readdirSync(cwd, { recursive: true }).map(String).sort();
	const result = runCli(["init", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.alreadyInitialized, true);
	assert.equal(result.json.initialized, false);
	assert.deepEqual(result.json.created, []);
	assert.equal(readFile(cwd, ".hiss/config.yaml"), "schema: spec-driven\n# custom\n");
	assert.equal(readFile(cwd, ".hiss/.gitignore"), "custom\n");
	assert.deepEqual(readdirSync(cwd, { recursive: true }).map(String).sort(), before);
});

test("init supports a target path argument", (t) => {
	const cwd = tempProject(t);
	const target = join(cwd, "nested", "project");
	writeFiles(cwd, { "nested/project/.keep": "" });
	const result = runCli(["init", "nested/project", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, target);
	assert.ok(existsSync(join(target, ".hiss", "config.yaml")));
	assert.equal(readFile(target, ".hiss/.gitignore"), "*\n");
});

test("new change scaffolds metadata only", (t) => {
	const cwd = tempProject(t);
	runCli(["init", "--json"], { cwd });
	const result = runCli(["new", "change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.change.id, "demo");
	assert.equal(result.json.change.schema, "spec-driven");
	assert.equal(result.json.root.path, cwd);
	const changeDir = join(cwd, ".hiss", "changes", "demo");
	assert.equal(result.json.change.path, changeDir);
	assert.deepEqual(readdirSync(changeDir), [".hiss.yaml"]);
	const meta = readFile(cwd, ".hiss/changes/demo/.hiss.yaml");
	assert.match(meta, /schema:\s*spec-driven/u);
	assert.match(meta, new RegExp(`created:\\s*${today()}`, "u"));

	const duplicate = runCli(["new", "change", "demo", "--json"], { cwd });
	assert.notEqual(duplicate.status, 0);
	assert.equal(duplicate.json.ok, false);
	assert.deepEqual(readdirSync(changeDir), [".hiss.yaml"]);
});

test("new change rejects invalid names", (t) => {
	const cwd = tempProject(t);
	runCli(["init", "--json"], { cwd });
	for (const name of ["../escape", "a/b", ""]) {
		const result = runCli(["new", "change", name, "--json"], { cwd });
		assert.notEqual(result.status, 0);
		assert.equal(result.json.ok, false);
	}
	assert.ok(!existsSync(join(cwd, ".hiss", "changes", "escape")));
});

test("sync specs creates a new capability from a delta and keeps the change in place", (t) => {
	const cwd = tempProject(t);
	runCli(["init", "--json"], { cwd });
	writeFiles(cwd, {
		".hiss/changes/demo/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
		".hiss/changes/demo/specs/export/spec.md": newCapabilityDelta("Lets users export their data in a portable format they can keep or import elsewhere."),
	});
	const result = runCli(["sync", "specs", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, cwd);
	assert.ok(existsSync(join(cwd, ".hiss", "changes", "demo", ".hiss.yaml")));
	assert.ok(!existsSync(join(cwd, ".hiss", "changes", "archive", `${today()}-demo`)));
	const spec = readFile(cwd, ".hiss/specs/export/spec.md");
	assert.match(spec, /^# export Specification$/mu);
	assert.match(spec, /## Purpose\n\nLets users export their data/u);
	assert.match(spec, /## Requirements/u);
	assert.match(spec, /### Requirement: Export data/u);
	assert.match(spec, /The system SHALL let users export their data as CSV\./u);
	assert.match(spec, /#### Scenario: Successful export/u);
	assert.match(spec, /\*\*WHEN\*\* the user clicks Export/u);
	assert.match(spec, /\*\*THEN\*\* the system downloads a CSV file/u);
	assert.equal(runCli(["validate", "--specs", "--json"], { cwd }).status, 0);

	const positional = runCli(["sync", "specs", "demo", "--json"], { cwd });
	assert.equal(positional.status, 0, positional.stderr);
	const single = runCli(["sync", "specs", "--json"], { cwd });
	assert.equal(single.status, 0, single.stderr);
});

test("sync specs applies added, modified, removed and renamed and preserves unrelated content", (t) => {
	const cwd = tempProject(t);
	runCli(["init", "--json"], { cwd });
	writeFiles(cwd, {
		".hiss/specs/cap/spec.md": [
			"# cap Specification",
			"",
			"## Purpose",
			"",
			"A capability with several requirements and an authored notes section that must survive.",
			"",
			"## Notes",
			"",
			"Hand-written notes that are unrelated to the delta.",
			"",
			"## Requirements",
			"",
			"### Requirement: Keep",
			"",
			"The system SHALL keep this requirement unchanged.",
			"",
			"#### Scenario: Keep works",
			"",
			"- **WHEN** the system runs",
			"- **THEN** keep still works",
			"",
			"### Requirement: Modify",
			"",
			"The system SHALL do the old thing.",
			"",
			"#### Scenario: Old behavior",
			"",
			"- **WHEN** the old input arrives",
			"- **THEN** the old output is produced",
			"",
			"### Requirement: Remove",
			"",
			"The system SHALL do something obsolete.",
			"",
			"#### Scenario: Obsolete behavior",
			"",
			"- **WHEN** it runs",
			"- **THEN** obsolete output appears",
			"",
			"### Requirement: Rename",
			"",
			"The system SHALL provide the old name.",
			"",
			"#### Scenario: Renamed behavior",
			"",
			"- **WHEN** the renamed requirement runs",
			"- **THEN** it keeps its behavior",
			"",
			"## Trailing Notes",
			"",
			"Another authored section after the requirements.",
			"",
		].join("\n"),
		".hiss/changes/demo/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
		".hiss/changes/demo/specs/cap/spec.md": [
			"# Spec Delta",
			"",
			"## ADDED Requirements",
			"",
			"### Requirement: New",
			"",
			"The system SHALL do a brand new thing.",
			"",
			"#### Scenario: New behavior",
			"",
			"- **WHEN** the new input arrives",
			"- **THEN** the new output appears",
			"",
			"## MODIFIED Requirements",
			"",
			"### Requirement: Modify",
			"",
			"The system SHALL do the new thing.",
			"",
			"#### Scenario: New behavior",
			"",
			"- **WHEN** the new input arrives",
			"- **THEN** the new output is produced",
			"",
			"## REMOVED Requirements",
			"",
			"### Requirement: Remove",
			"",
			"## RENAMED Requirements",
			"",
			"- FROM: `### Requirement: Rename`",
			"- TO: `### Requirement: Renamed`",
			"",
		].join("\n"),
	});
	const result = runCli(["sync", "specs", "--change", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	const spec = readFile(cwd, ".hiss/specs/cap/spec.md");
	assert.match(spec, /### Requirement: Keep\b/u);
	assert.match(spec, /The system SHALL keep this requirement unchanged\./u);
	assert.match(spec, /### Requirement: Modify\b/u);
	assert.match(spec, /The system SHALL do the new thing\./u);
	assert.ok(!spec.includes("The system SHALL do the old thing."));
	assert.match(spec, /#### Scenario: New behavior/u);
	assert.ok(!spec.includes("### Requirement: Remove"));
	assert.ok(!spec.includes("The system SHALL do something obsolete."));
	assert.ok(!spec.includes("### Requirement: Rename\n"));
	assert.match(spec, /### Requirement: Renamed\b/u);
	assert.match(spec, /The system SHALL provide the old name\./u);
	assert.match(spec, /### Requirement: New\b/u);
	assert.match(spec, /The system SHALL do a brand new thing\./u);
	assert.match(spec, /## Purpose\n\nA capability with several requirements and an authored notes section that must survive\./u);
	assert.match(spec, /## Notes\n\nHand-written notes that are unrelated to the delta\./u);
	assert.match(spec, /## Trailing Notes\n\nAnother authored section after the requirements\./u);
	assert.equal(runCli(["validate", "--specs", "--json"], { cwd }).status, 0);
});

test("retiring a capability requires retire_capabilities and no other authored content", (t) => {
	const cwd = tempProject(t);
	runCli(["init", "--json"], { cwd });
	const spec = mainSpec("cap", "Purpose text for the retiring capability that is long enough for strict validation.", [
		{
			name: "Only requirement",
			text: "The system SHALL be removed.",
			scenarios: [{ name: "Exists", when: "- **WHEN** it exists", then: "- **THEN** it can be removed" }],
		},
	]);
	const delta = [
		"# Spec Delta",
		"",
		"## REMOVED Requirements",
		"",
		"### Requirement: Only requirement",
		"",
		"**Reason**: Replaced.",
		"",
		"**Migration**: Do nothing.",
		"",
	].join("\n");
	writeFiles(cwd, {
		".hiss/specs/cap/spec.md": spec,
		".hiss/changes/demo/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
		".hiss/changes/demo/specs/cap/spec.md": delta,
	});
	const refused = runCli(["sync", "specs", "--change", "demo", "--json"], { cwd });
	assert.notEqual(refused.status, 0);
	assert.equal(refused.json.ok, false);
	assert.equal(readFile(cwd, ".hiss/specs/cap/spec.md"), spec);

	writeFiles(cwd, { ".hiss/changes/demo/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\nretire_capabilities: true\n" });
	const allowed = runCli(["sync", "specs", "--change", "demo", "--json"], { cwd });
	assert.equal(allowed.status, 0, allowed.stderr);
	assert.ok(!existsSync(join(cwd, ".hiss", "specs", "cap", "spec.md")));
});

test("a capability with other authored content is not retired", (t) => {
	const cwd = tempProject(t);
	runCli(["init", "--json"], { cwd });
	writeFiles(cwd, {
		".hiss/specs/cap/spec.md": [
			"# cap Specification",
			"",
			"## Purpose",
			"",
			"A capability with authored notes that must be kept when its last requirement is removed.",
			"",
			"## Notes",
			"",
			"Keep this note.",
			"",
			"## Requirements",
			"",
			"### Requirement: Only requirement",
			"",
			"The system SHALL be removed.",
			"",
			"#### Scenario: Exists",
			"",
			"- **WHEN** it exists",
			"- **THEN** it can be removed",
			"",
		].join("\n"),
		".hiss/changes/demo/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\nretire_capabilities: true\n",
		".hiss/changes/demo/specs/cap/spec.md": [
			"# Spec Delta",
			"",
			"## REMOVED Requirements",
			"",
			"### Requirement: Only requirement",
			"",
		].join("\n"),
	});
	const result = runCli(["sync", "specs", "--change", "demo", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
	assert.match(readFile(cwd, ".hiss/specs/cap/spec.md"), /Keep this note\./u);
});

test("archive merges deltas and moves the change under its dated archive path", (t) => {
	const cwd = tempProject(t);
	runCli(["init", "--json"], { cwd });
	writeFiles(cwd, {
		".hiss/changes/demo/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
		".hiss/changes/demo/proposal.md": "# Proposal\n",
		".hiss/changes/demo/specs/export/spec.md": newCapabilityDelta("Lets users export their data in a portable format they can keep or import elsewhere."),
	});
	const result = runCli(["archive", "demo", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	const archivedAs = `${today()}-demo`;
	assert.equal(result.json.archive.change, "demo");
	assert.equal(result.json.archive.archivedAs, archivedAs);
	const archivedPath = join(cwd, ".hiss", "changes", "archive", archivedAs);
	assert.equal(result.json.archive.path, archivedPath);
	assert.ok(existsSync(join(archivedPath, ".hiss.yaml")));
	assert.ok(existsSync(join(archivedPath, "proposal.md")));
	assert.ok(!existsSync(join(cwd, ".hiss", "changes", "demo")));
	assert.equal(result.json.archive.specsUpdated, true);
	assert.match(readFile(cwd, ".hiss/specs/export/spec.md"), /### Requirement: Export data/u);
	assert.equal(runCli(["validate", "--specs", "--json"], { cwd }).status, 0);
	assert.ok(!existsSync(join(cwd, ".hiss", "changes", "archive", `${today()}-${archivedAs}`)));
});

test("archive does not stack a date prefix and refuses an existing archive target", (t) => {
	const cwd = tempProject(t);
	runCli(["init", "--json"], { cwd });
	writeFiles(cwd, {
		".hiss/changes/2026-12-20-dated/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-20\n",
		".hiss/changes/2026-12-20-dated/tasks.md": "# Tasks\n",
	});
	const dated = runCli(["archive", "2026-12-20-dated", "--json"], { cwd });
	assert.equal(dated.status, 0, dated.stderr);
	assert.equal(dated.json.archive.archivedAs, "2026-12-20-dated");
	assert.ok(existsSync(join(cwd, ".hiss", "changes", "archive", "2026-12-20-dated")));

	writeFiles(cwd, {
		".hiss/changes/demo/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
		".hiss/changes/archive/collision/.hiss.yaml": "schema: spec-driven\ncreated: 2026-12-24\n",
	});
	// The archive name for demo carries today's date; pre-create the target collision.
	const targetName = `${today()}-demo`;
	writeFiles(cwd, { [`.hiss/changes/archive/${targetName}/.keep`]: "" });
	const collision = runCli(["archive", "demo", "--json"], { cwd });
	assert.notEqual(collision.status, 0);
	assert.equal(collision.json.ok, false);
	assert.ok(existsSync(join(cwd, ".hiss", "changes", "demo")));
});
