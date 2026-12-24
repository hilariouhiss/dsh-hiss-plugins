/**
 * The `hiss-fix` automatic skill's contract: an end-to-end staged flow, root-cause
 * evidence, solution comparison, an autonomous choice with targeted questions, and
 * implementation with verification instead of a routine confirmation gate. `/fix`
 * itself uses the unified prompt in `lib/workflow/policy.js`.
 *
 * `fix-prompt.js` imports no host package, so this file runs wherever `node --test` does.
 *
 * @module dsh-hiss-work/test/extend/fix-prompt
 */
import test from "node:test";
import assert from "node:assert/strict";
import { buildFixSkill } from "../../lib/extend/fix-prompt.js";

/** The content of the model-invocable `hiss-fix` workflow skill. */
const SKILL = buildFixSkill();

test("the skill frames a natural-language bug request", () => {
	assert.match(SKILL, /Use when the user asks to diagnose or fix a bug, failure, or regression/u);
	assert.match(SKILL, /Treat the user's request and conversation as the bug report/u);
	assert.match(SKILL, /ask the user for the failing behavior, the expected behavior, and the reproduction, then stop and wait/u);
	assert.doesNotMatch(SKILL, /No symptom was supplied with \/fix/u);
});

test("the stages run from root cause through solution choice to implementation", () => {
	let cursor = -1;
	for (const stage of ["Locate the root cause", "Explore solutions", "Choose a solution", "Implement and verify"]) {
		const at = SKILL.indexOf(stage);
		assert.ok(at > cursor, `${stage} must appear after the previous stage`);
		cursor = at;
	}
	assert.match(SKILL, /Follow the stages below end to end/u);
});

test("the root cause and its evidence are required", () => {
	assert.match(SKILL, /Find the mechanism that produces the symptom/u);
	assert.match(SKILL, /Cite concrete evidence/u);
	assert.match(SKILL, /hypotheses you ruled out/u);
	assert.match(SKILL, /verified from what you suspect/u);
	assert.match(SKILL, /do not guess/u);
});

test("solutions are compared before one is chosen", () => {
	assert.match(SKILL, /smallest direct fix/u);
	assert.match(SKILL, /meaningful alternative/u);
	assert.match(SKILL, /trade-offs/u);
	assert.match(SKILL, /how you would verify it/u);
	assert.match(SKILL, /no alternative is credible/u);
});

test("a clear local choice proceeds without asking, while a decision that needs the user asks once", () => {
	assert.match(SKILL, /Choose the option best supported by evidence/u);
	assert.match(SKILL, /Continue without asking when the choice is clear and the change is local and reversible/u);
	assert.match(SKILL, /Ask one specific question and wait only when/u);
	assert.match(SKILL, /requirements are ambiguous/u);
	assert.match(SKILL, /requirements conflict/u);
	assert.match(SKILL, /depends on user preference/u);
	assert.match(SKILL, /authorization is missing/u);
	assert.match(SKILL, /material risk/u);
	assert.match(SKILL, /Do not implement until it is answered/u);
});

test("the chosen fix is implemented and verified end to end", () => {
	assert.match(SKILL, /Implement the chosen fix/u);
	assert.match(SKILL, /fails without the fix/u);
	assert.match(SKILL, /Run the relevant checks/u);
	assert.match(SKILL, /chosen fix and the alternatives you rejected/u);
	assert.match(SKILL, /checks you ran and their results/u);
	assert.match(SKILL, /remaining risks/u);
	assert.match(SKILL, /Do not claim a check you did not run/u);
});

test("there is no routine confirmation gate before implementation", () => {
	assert.doesNotMatch(SKILL, /investigation and reporting only/u);
	assert.doesNotMatch(SKILL, /Only after the user confirms/u);
	assert.doesNotMatch(SKILL, /ask whether to apply the proposed fix/u);
	assert.doesNotMatch(SKILL, /A question or a comment on the report is not confirmation/u);
	assert.doesNotMatch(SKILL, /Do not edit or write files/u);
	assert.doesNotMatch(SKILL, /Read-only checks and failing tests/u);
});

test("the skill keeps the always-on workflow triage and OpenSpec ownership", () => {
	assert.match(SKILL, /The unified workflow is always active/u);
	assert.match(SKILL, /classify intrinsic complexity first \(Direct, Focused, Full change\)/u);
	assert.match(SKILL, /OpenSpec own Full-change artifacts/u);
	assert.match(SKILL, /confirmation or new-request apply boundary/u);
	assert.doesNotMatch(SKILL, /If `hiss-workflow` is available in this session/u);
});
