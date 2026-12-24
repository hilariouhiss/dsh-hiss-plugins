import test from "node:test";
import assert from "node:assert/strict";
import { buildMigrationPrompt } from "../../lib/workflow/migration.js";

const CLI = 'node "C:/pkg/bin/hiss-cli.js"';
const CWD = "C:/work/demo";

test("migration preview inventories both legacy frameworks without writing files", () => {
	const text = buildMigrationPrompt({ cwd: CWD, apply: false, cliCommand: CLI });
	assert.ok(text.includes(CWD));
	assert.ok(text.includes(CLI));
	for (const path of [".hiss/", ".hiss.yaml", "docs/superpowers/specs", "docs/superpowers/plans", ".superpowers/", ".agents/skills", ".dsh/skills"]) assert.ok(text.includes(path), path);
	assert.match(text, /generated `hiss-\*` skills/u);
	assert.equal(text.includes("openspec/"), false, "the prompt no longer names the old project directory");
	assert.equal(text.includes("`openspec-*`"), false, "the prompt no longer names the old skill prefix");
	assert.doesNotMatch(text, /Bundled OpenSpec CLI/u);
	assert.match(text, /hiss-cli \(first-party OpenSpec CLI\): /u);
	assert.match(text, /planning and inspection only/iu);
	assert.match(text, /do not (modify|edit|write|move|delete)/iu);
	assert.match(text, /\/workflow migrate --apply/u);
	assert.match(text, /confirmation/u);
});

test("migration apply preserves originals, existing OpenSpec authority and unrelated files", () => {
	const text = buildMigrationPrompt({ cwd: CWD, apply: true, cliCommand: CLI });
	assert.match(text, /explicit(ly)? (requested|authorized|applied)|already (asked|authorized)/iu);
	assert.match(text, /\.dsh-hiss-work\/migration-backup\//u);
	assert.equal(text.includes(".dsh-hiss-plugins"), false);
	assert.match(text, /backup|back up/iu);
	assert.match(text, /existing OpenSpec.*authoritative/iu);
	assert.match(text, /never overwrite|do not overwrite/iu);
	assert.match(text, /do not delete|never delete/iu);
	assert.match(text, /brainstorming.*writing-plans.*hiss-\*/su);
	assert.match(text, /Keep the `\.hiss\/` root in place/u);
	assert.equal(text.includes("openspec/"), false);
	assert.doesNotMatch(text, /Bundled OpenSpec CLI/u);
	assert.match(text, /unrelated skills/iu);
	assert.match(text, /do not commit|no git commit/iu);
	assert.match(text, /Never install|never install/iu);
});
