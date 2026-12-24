import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { loadChangeMeta, loadConfig, parseYaml } from "../../lib/openspec/yaml.js";
import { tempProject, writeFiles } from "./helpers.js";

test("reads comments, scalars, block scalars and nested maps", () => {
	const parsed = parseYaml(
		[
			"schema: spec-driven",
			"skillsScope: project",
			"context: |",
			"  First line.",
			"  Second line.",
			"rules:",
			"  proposal:",
			"    - Keep proposals short",
			"    - Always state what is out of scope",
			"  tasks:",
			"    - Max two hours",
			"operations:",
			"  apply:",
			"    guidance:",
			"      - Keep test summaries concise",
			"  archive:",
			"    guidance:",
			"      - Summarize the outcome",
			"",
		].join("\n"),
		"openspec/config.yaml",
	);
	assert.equal(parsed.schema, "spec-driven");
	assert.equal(parsed.skillsScope, "project");
	assert.equal(parsed.context, "First line.\nSecond line.\n");
	assert.deepEqual(parsed.rules, {
		proposal: ["Keep proposals short", "Always state what is out of scope"],
		tasks: ["Max two hours"],
	});
	assert.deepEqual(parsed.operations.apply.guidance, ["Keep test summaries concise"]);
	assert.deepEqual(parsed.operations.archive.guidance, ["Summarize the outcome"]);
});

test("reads folded block scalars, quotes, booleans and nulls", () => {
	const parsed = parseYaml(
		[
			"context: >",
			"  One line",
			"  continues here.",
			"",
			"  New paragraph.",
			"skillsScope: \"project\"",
			"skip_specs: true",
			"retire_capabilities: false",
			"created: 2026-12-24",
			"empty:",
			"",
		].join("\n"),
		"openspec/changes/x/.openspec.yaml",
	);
	assert.equal(parsed.context, "One line continues here.\nNew paragraph.\n");
	assert.equal(parsed.skillsScope, "project");
	assert.equal(parsed.skip_specs, true);
	assert.equal(parsed.retire_capabilities, false);
	assert.equal(parsed.created, "2026-12-24");
	assert.equal(parsed.empty, null);
});

test("reports unsupported syntax with the file and key", () => {
	assert.throws(
		() => parseYaml("rules: [a, b]\n", "openspec/config.yaml"),
		(error) => {
			assert.match(error.message, /openspec\/config\.yaml/u);
			assert.match(error.message, /rules/u);
			return true;
		},
	);
	assert.throws(
		() => parseYaml("context: |\n  ok\nbroken line\n", "openspec/config.yaml"),
		(error) => {
			assert.match(error.message, /openspec\/config\.yaml/u);
			return true;
		},
	);
	assert.throws(
		() => parseYaml("rules:\n  proposal:\n    - a\n   bad-indent: b\n", "openspec/config.yaml"),
		(error) => {
			assert.match(error.message, /openspec\/config\.yaml/u);
			return true;
		},
	);
});

test("loadConfig reads the documented keys and defaults missing config", (t) => {
	const root = tempProject(t);
	writeFiles(root, {
		"openspec/config.yaml": [
			"schema: spec-driven",
			"skillsScope: project",
			"context: |",
			"  Write all artifacts in English.",
			"rules:",
			"  proposal:",
			"    - Keep it concise",
			"operations:",
			"  apply:",
			"    guidance:",
			"      - Run the tests",
			"",
		].join("\n"),
	});
	const config = loadConfig(root);
	assert.equal(config.schema, "spec-driven");
	assert.equal(config.skillsScope, "project");
	assert.equal(config.context.trim(), "Write all artifacts in English.");
	assert.deepEqual(config.rules.proposal, ["Keep it concise"]);
	assert.deepEqual(config.operations.apply.guidance, ["Run the tests"]);

	const empty = tempProject(t);
	assert.equal(loadConfig(empty).schema, "spec-driven");
});

test("an unsupported schema names the file and key", (t) => {
	const root = tempProject(t);
	writeFiles(root, { "openspec/config.yaml": "schema: ticket-driven\n" });
	assert.throws(
		() => loadConfig(root),
		(error) => {
			assert.match(error.message, /config\.yaml/u);
			assert.match(error.message, /ticket-driven/u);
			assert.match(error.message, /schema/u);
			return true;
		},
	);
});

test("unsupported config syntax names the file and key", (t) => {
	const root = tempProject(t);
	writeFiles(root, { "openspec/config.yaml": "rules: {proposal: [a]}\n" });
	assert.throws(
		() => loadConfig(root),
		(error) => {
			assert.match(error.message, /config\.yaml/u);
			assert.match(error.message, /rules/u);
			return true;
		},
	);
});

test("loadChangeMeta reads the four documented keys", (t) => {
	const root = tempProject(t);
	writeFiles(root, {
		"openspec/changes/demo/.openspec.yaml": [
			"schema: spec-driven",
			"created: 2026-12-24",
			"skip_specs: true",
			"retire_capabilities: true",
			"",
		].join("\n"),
	});
	const meta = loadChangeMeta(root, "demo");
	assert.equal(meta.schema, "spec-driven");
	assert.equal(meta.created, "2026-12-24");
	assert.equal(meta.skip_specs, true);
	assert.equal(meta.retire_capabilities, true);
	const file = join(root, "openspec", "changes", "demo", ".openspec.yaml");
	assert.ok(file.length > 0);
});

test("unsupported change schema or syntax names the file and key", (t) => {
	const root = tempProject(t);
	writeFiles(root, { "openspec/changes/demo/.openspec.yaml": "schema: other-schema\n" });
	assert.throws(
		() => loadChangeMeta(root, "demo"),
		(error) => {
			assert.match(error.message, /\.openspec\.yaml/u);
			assert.match(error.message, /other-schema/u);
			assert.match(error.message, /schema/u);
			return true;
		},
	);
	writeFiles(root, { "openspec/changes/demo/.openspec.yaml": "skip_specs: [true]\n" });
	assert.throws(
		() => loadChangeMeta(root, "demo"),
		(error) => {
			assert.match(error.message, /\.openspec\.yaml/u);
			assert.match(error.message, /skip_specs/u);
			return true;
		},
	);
});
