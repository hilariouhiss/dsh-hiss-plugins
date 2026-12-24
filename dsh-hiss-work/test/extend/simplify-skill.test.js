/**
 * The `/simplify` skill contract: explicit user invocation, scoped cleanup of
 * wording, terminology, code and tests, verification and honest reporting. The
 * definition is pure data so these tests need no DSH host.
 *
 * @module dsh-hiss-work/test/extend/simplify-skill
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { simplifySkill } from "../../lib/extend/simplify-skill.js";

const CONTENT = simplifySkill.content;

test("the skill routes the simplify command without requiring a specific target", () => {
	assert.equal(simplifySkill.name, "simplify");
	assert.match(simplifySkill.description, /wording|terminology/iu);
	assert.match(simplifySkill.description, /code|tests/iu);
	assert.match(CONTENT, /\/simplify \[target or focus\]/u);
	assert.match(CONTENT, /treat it as the target or focus/iu);
});

test("no argument uses the current task scope and unclear scope asks before editing", () => {
	assert.match(CONTENT, /no argument/iu);
	assert.match(CONTENT, /current task's changes and directly related files/iu);
	assert.match(CONTENT, /unprompted repository-wide cleanup/iu);
	assert.match(CONTENT, /ask one specific question and wait/iu);
});

test("wording is tightened in Chinese and English without losing meaning", () => {
	assert.match(CONTENT, /Chinese and English/u);
	assert.match(CONTENT, /preserve the artifact's language/iu);
	assert.match(CONTENT, /facts, required detail, commands, paths, code samples, and formatting/iu);
	assert.match(CONTENT, /repetition, filler, and unnecessarily indirect wording/iu);
});

test("terminology is unified while external contracts keep their names", () => {
	assert.match(CONTENT, /one term per concept/iu);
	assert.match(CONTENT, /project's established term/iu);
	assert.match(CONTENT, /public identifiers, protocol fields, persisted values, or stable error codes/iu);
	assert.match(CONTENT, /report the conflict and the proposed choice/iu);
});

test("code simplification preserves behavior, constraints and existing mechanisms", () => {
	assert.match(CONTENT, /preserve supported behavior, public contracts, error semantics/iu);
	assert.match(CONTENT, /trust-boundary validation, security, accessibility, and performance constraints/iu);
	assert.match(CONTENT, /reuse existing mechanisms/iu);
	assert.match(CONTENT, /dead paths, duplicated logic, redundant state, avoidable nesting/iu);
	assert.match(CONTENT, /Do not add dependencies/iu);
	assert.match(CONTENT, /Line count is not a goal/iu);
});

test("tests keep distinct coverage and assertion strength", () => {
	assert.match(CONTENT, /distinct regression, boundary, and error coverage/iu);
	assert.match(CONTENT, /assertion strength/iu);
	assert.match(CONTENT, /remove or merge only duplication you can prove/iu);
	assert.match(CONTENT, /confirm the remaining test still fails on the protected fault/iu);
	assert.match(CONTENT, /Do not change expected outcomes to fit the code/iu);
	assert.match(CONTENT, /Report a discovered bug instead of hiding it/iu);
});

test("the skill requires checks and an honest report without committing changes", () => {
	assert.match(CONTENT, /Record the relevant check baseline/iu);
	assert.match(CONTENT, /Do not commit, change git history, or install dependencies/iu);
	assert.match(CONTENT, /what changed, which terms were unified/iu);
	assert.match(CONTENT, /tests modified versus tests run unchanged/iu);
	assert.match(CONTENT, /not claim a green baseline/iu);
	assert.match(CONTENT, /unverified or unresolved items/iu);
});

test("the skill follows ordered stages and asks only when a cleanup decision needs the user", () => {
	let cursor = -1;
	for (const stage of ["## 1. Choose the scope", "## 2. Explore candidate cleanup", "## 3. Choose safe changes", "## 4. Apply and verify", "## 5. Report"]) {
		const at = CONTENT.indexOf(stage);
		assert.ok(at > cursor, `${stage} must appear after the previous stage`);
		cursor = at;
	}
	assert.match(CONTENT, /Work through these stages in order/u);
	assert.match(CONTENT, /without pausing for routine confirmation/u);
	assert.match(CONTENT, /Ask the user only when the scope, terminology choice, or a change to supported behavior needs their input/u);
	assert.match(CONTENT, /Choose the smallest set of candidates/u);
	assert.match(CONTENT, /Continue without asking when the scope is clear and the chosen simplifications preserve behavior, contracts, and coverage/u);
});

test("the skill applies to direct natural-language cleanup requests as well as /simplify", () => {
	assert.match(simplifySkill.description, /Use automatically when the user asks to simplify, tighten, or clean up/iu);
	assert.match(simplifySkill.description, /even without typing \/simplify/iu);
	assert.match(CONTENT, /Apply when the user asks to simplify, tighten, or clean up/iu);
	assert.match(CONTENT, /Treat a natural-language target or focus the same as text after the command/iu);
	assert.match(CONTENT, /When the user supplies a target or focus in the request or after `\/simplify`/iu);
	assert.match(CONTENT, /With no argument or explicit target/u);
});

test("the adapted skill ships its pinned MIT attribution", () => {
	const notice = new URL("../../upstream/legend-skills/NOTICE.md", import.meta.url);
	assert.ok(existsSync(notice), "the adapted skill must keep its upstream notice in upstream/legend-skills/");
	const text = readFileSync(notice, "utf8");
	assert.match(text, /MIT License/u);
	assert.match(text, /Copyright \(c\) 2026 LegendApp/u);
	assert.match(text, /github\.com\/legendapp\/legend-skills/u);
	assert.match(text, /simplify\/SKILL\.md/u);
	assert.match(text, /ae2899de0f3ae2f8e6242a644558c4547afcf0f0/u);
});
