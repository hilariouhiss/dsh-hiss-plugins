import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { buildInitPrompt } from "../../lib/extend/init-prompt.js";
import { buildAgentsMdPrompt } from "../../lib/agents-md/prompt.js";

const ROOT = "C:/work/project";
const TARGET = join(ROOT, "AGENTS.md");

function count(haystack, needle) {
	return haystack.split(needle).length - 1;
}

test("the prompt names the project root and AGENTS.md target and includes the init procedure", () => {
	const prompt = buildAgentsMdPrompt({ root: ROOT, exists: false });
	assert.ok(prompt.includes(ROOT), "names the project root");
	assert.ok(prompt.includes(TARGET), "names the target file");
	assert.ok(prompt.includes(buildInitPrompt(ROOT)), "embeds the full existing init prompt");
	assert.ok(prompt.endsWith(buildInitPrompt(ROOT)));
	assert.equal(count(prompt, buildInitPrompt(ROOT)), 1, "the init prompt appears exactly once");
});

test("a missing file is described as missing", () => {
	const prompt = buildAgentsMdPrompt({ root: ROOT, exists: false });
	assert.match(prompt, /Automatic AGENTS\.md maintenance/u);
	assert.match(prompt, /is missing/u);
	assert.doesNotMatch(prompt, /is outdated/u);
	assert.doesNotMatch(prompt, /changed since the last maintenance/u);
});

test("an existing file is described as outdated because structure or manifests changed", () => {
	const prompt = buildAgentsMdPrompt({ root: ROOT, exists: true });
	assert.match(prompt, /Automatic AGENTS\.md maintenance/u);
	assert.match(prompt, /is outdated because the repository structure or manifests changed since the last maintenance/u);
	assert.doesNotMatch(prompt, /is missing/u);
});

test("the preamble instructs immediate execution, limited edits and no commit", () => {
	for (const exists of [false, true]) {
		const prompt = buildAgentsMdPrompt({ root: ROOT, exists });
		const preamble = prompt.slice(0, prompt.length - buildInitPrompt(ROOT).length);
		assert.match(preamble, /\/init/u, "names the /init procedure");
		assert.match(preamble, /procedure below/u);
		assert.match(preamble, /now/u);
		assert.match(preamble, /without routine confirmation/u);
		assert.match(preamble, /Edit only `AGENTS\.md`/u);
		assert.match(preamble, /commit nothing/u);
	}
});

test("the preamble differs only by the stated reason", () => {
	const missing = buildAgentsMdPrompt({ root: ROOT, exists: false });
	const outdated = buildAgentsMdPrompt({ root: ROOT, exists: true });
	assert.notEqual(missing, outdated);
	const other = buildAgentsMdPrompt({ root: "D:/other/repo", exists: false });
	assert.ok(other.includes("D:/other/repo"));
	assert.ok(other.includes(join("D:/other/repo", "AGENTS.md")));
	assert.ok(!other.includes(ROOT));
});
