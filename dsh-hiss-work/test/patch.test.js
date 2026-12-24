import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const patch = readFileSync(new URL("../cordis.patch.yml", import.meta.url), "utf8");

/** Comment and blank lines carry the rationale for the shape, never the shape itself. */
const structural = patch
	.split("\n")
	.map((text, index) => ({ text, number: index + 1 }))
	.filter(({ text }) => text.trim() !== "" && !text.trimStart().startsWith("#"));

/** One `- id:` entry; its indentation says whether it is a row or a nested child. */
const ROW = /^(?<indent> *)- id: *(?<id>\S+)\s*$/u;

/** Parse the patch into rows: each entry plus every structural line that follows it. */
function parseRows() {
	const rows = [];
	for (const { text, number } of structural) {
		const match = ROW.exec(text);
		if (match) rows.push({ id: match.groups.id, indent: match.groups.indent.length, line: number, body: [text] });
		else if (rows.length > 0) rows.at(-1).body.push(text);
	}
	return rows;
}

const rows = parseRows();

test("the patch inserts exactly one top-level row", () => {
	assert.equal((patch.match(/^- insert:\s*$/gmu) ?? []).length, 1, "the patch is a single insert layer");
	assert.equal(rows.length, 1, `expected one row, found: ${rows.map((row) => row.id).join(", ")}`);
	assert.equal(rows[0].indent, 4, "the row must be a top-level row, not a child of another row");
});

test("the row is the package itself", () => {
	assert.equal(rows[0].id, manifest.name, "the row id is the package name");
	assert.equal(rows[0].id, "dsh-hiss-work");
	const name = /name:\s*['"]?([^'"\s]+)['"]?\s*$/mu.exec(rows[0].body.join("\n"))?.[1];
	assert.equal(name, manifest.name, "the row mounts the package's main entry");
});

test("no row is a cordis:group", () => {
	// A group hides its children from the plugin manager; one always-on plugin has no children.
	assert.ok(
		!/cordis:group/u.test(structural.map(({ text }) => text).join("\n")),
		"the bundle must mount one row, never a group",
	);
});

test("no feature row, feature subpath or realm option remains", () => {
	const ids = rows.map((row) => row.id);
	for (const retired of [
		"dsh-hiss-plugins",
		"dsh-hiss-plugins-gitbash",
		"dsh-hiss-plugins-workflow",
		"dsh-hiss-plugins-ponytail",
		"dsh-hiss-plugins-extend",
		"dsh-hiss-plugins-superpowers",
		"dsh-hiss-plugins-openspec",
	]) {
		assert.ok(!ids.includes(retired), `${retired} must not come back`);
	}
	const body = rows[0].body.join("\n");
	assert.ok(!/^\s*isolate:/mu.test(body), "the git-bash realm is created at runtime, not by the patch");
	assert.ok(!/disabled:/mu.test(body), "the single row is never disabled by the patch");
	assert.ok(!/\/gitbash|\/workflow|\/ponytail|\/extend/u.test(body), "the row names no feature subpath");
});
