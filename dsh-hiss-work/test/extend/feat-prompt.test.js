/**
 * The `hiss-feat` automatic skill's contract: an end-to-end staged flow from
 * understanding through design choice to test-first implementation and verification,
 * with targeted questions instead of a routine confirmation gate. `/feat` itself uses
 * the unified prompt in `lib/workflow/policy.js`.
 *
 * `feat-prompt.js` imports no host package, so this file runs wherever `node --test` does.
 *
 * @module dsh-hiss-work/test/extend/feat-prompt
 */
import test from "node:test";
import assert from "node:assert/strict";
import { buildFeatSkill } from "../../lib/extend/feat-prompt.js";

/** The content of the model-invocable `hiss-feat` workflow skill. */
const SKILL = buildFeatSkill();

test("the skill frames a natural-language feature request", () => {
	assert.match(SKILL, /Use when the user asks to add, build, implement, or change a feature/u);
	assert.match(SKILL, /Treat the user's request and conversation as the feature request/u);
	assert.match(SKILL, /ask the user for the feature, expected behavior, and acceptance criteria, then stop and wait/u);
	assert.doesNotMatch(SKILL, /No feature was supplied with \/feat/u);
});

test("the stages run from understanding through design choice to test-first implementation", () => {
	let cursor = -1;
	for (const stage of ["Understand the request and the code", "Explore designs", "Choose a design", "Implement test-first", "Verify and report"]) {
		const at = SKILL.indexOf(stage);
		assert.ok(at > cursor, `${stage} must appear after the previous stage`);
		cursor = at;
	}
	assert.match(SKILL, /Follow the stages below end to end/u);
});

test("understanding starts from the current code and conventions", () => {
	assert.match(SKILL, /Restate the feature/u);
	assert.match(SKILL, /Read the code the feature touches/u);
	assert.match(SKILL, /AGENTS\.md/u);
	assert.match(SKILL, /file paths and line numbers/u);
	assert.match(SKILL, /verified from what you suspect/u);
	assert.match(SKILL, /If no feature or intended behavior can be identified.*ask the specific question and stop/u);
	assert.match(SKILL, /carry them into the design choice/u);
	assert.doesNotMatch(SKILL, /If the request is ambiguous or a constraint is missing, ask/u);
});

test("designs are explored and compared before one is chosen", () => {
	assert.match(SKILL, /smallest sufficient design/u);
	assert.match(SKILL, /meaningful alternative/u);
	assert.match(SKILL, /no alternative is credible/u);
	assert.match(SKILL, /files and functions/u);
	assert.match(SKILL, /data\/API\/CLI/u);
	assert.match(SKILL, /New dependencies/u);
	assert.match(SKILL, /Backward compatibility and migration/u);
	assert.match(SKILL, /Non-goals/u);
	assert.match(SKILL, /risks/iu);
	assert.match(SKILL, /Acceptance criteria/u);
	assert.match(SKILL, /tests that prove each/u);
});

test("a clear local choice proceeds without asking, while a decision that needs the user asks once", () => {
	assert.match(SKILL, /Choose the design best supported by evidence/u);
	assert.match(SKILL, /Continue without asking when the choice is clear and the change is local and reversible/u);
	assert.match(SKILL, /Ask one specific question and wait only when/u);
	assert.match(SKILL, /scope or acceptance criteria are ambiguous/u);
	assert.match(SKILL, /requirements conflict/u);
	assert.match(SKILL, /depends on user preference/u);
	assert.match(SKILL, /authorization is missing/u);
	assert.match(SKILL, /material risk/u);
	assert.match(SKILL, /Do not implement until it is answered/u);
});

test("the chosen design is implemented test-first and verified", () => {
	assert.match(SKILL, /Implement the chosen design/u);
	assert.match(SKILL, /test-first/u);
	assert.match(SKILL, /failing test/u);
	assert.match(SKILL, /before writing the production code/u);
	assert.match(SKILL, /exact checks that must pass/u);
	assert.match(SKILL, /manual\/real-environment verification/u);
	assert.match(SKILL, /Run the relevant checks/u);
	assert.match(SKILL, /Do not claim a check you did not run/u);
	assert.match(SKILL, /chosen design and the alternatives you rejected/u);
	assert.match(SKILL, /remaining risks/u);
});

test("there is no routine confirmation gate before implementation", () => {
	assert.doesNotMatch(SKILL, /investigation and planning only/u);
	assert.doesNotMatch(SKILL, /Only after the user confirms/u);
	assert.doesNotMatch(SKILL, /ask whether to proceed/u);
	assert.doesNotMatch(SKILL, /A question or a comment on the plan is not confirmation/u);
	assert.doesNotMatch(SKILL, /Do not edit or write files/u);
	assert.doesNotMatch(SKILL, /install dependencies/u);
});

test("the skill keeps the always-on workflow triage and OpenSpec ownership", () => {
	assert.match(SKILL, /The unified workflow is always active/u);
	assert.match(SKILL, /classify intrinsic complexity first \(Direct, Focused, Full change\)/u);
	assert.match(SKILL, /OpenSpec own Full-change artifacts/u);
	assert.match(SKILL, /confirmation or new-request apply boundary/u);
	assert.doesNotMatch(SKILL, /If `hiss-workflow` is available in this session/u);
});
