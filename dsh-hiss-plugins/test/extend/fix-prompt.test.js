/**
 * The `/fix` instruction's contract: an end-to-end staged flow, root-cause
 * evidence, solution comparison, an autonomous choice with targeted questions,
 * and implementation with verification instead of a routine confirmation gate.
 *
 * `fix-prompt.js` imports no host package, so this file runs wherever `node --test` does.
 *
 * @module dsh-hiss-plugins/test/extend/fix-prompt
 */
import test from "node:test";
import assert from "node:assert/strict";
import { buildFixPrompt } from "../../lib/extend/fix-prompt.js";

/** The symptom named in the prompt, shared by the assertions below. */
const SYMPTOM = "checkout fails after token refresh";

/** The prompt for a known symptom, with surrounding whitespace on purpose. */
const PROMPT = buildFixPrompt(`  ${SYMPTOM}  `);

test("the symptom is embedded and trimmed", () => {
	assert.ok(PROMPT.includes(SYMPTOM));
	assert.ok(!PROMPT.includes(`  ${SYMPTOM}`), "surrounding whitespace is removed");
	assert.match(PROMPT, /Treat it as the bug report/u);
});

test("a bare invocation falls back to the conversation and asks when unclear", () => {
	for (const symptom of ["", "   ", undefined]) {
		const prompt = buildFixPrompt(symptom);
		assert.match(prompt, /No symptom was supplied with \/fix/u);
		assert.match(prompt, /Use the problem under discussion in this conversation/u);
		assert.match(prompt, /ask the user for the failing behavior/u);
		assert.match(prompt, /then stop and wait/u);
	}
});

test("the stages run from root cause through solution choice to implementation", () => {
	let cursor = -1;
	for (const stage of ["Locate the root cause", "Explore solutions", "Choose a solution", "Implement and verify"]) {
		const at = PROMPT.indexOf(stage);
		assert.ok(at > cursor, `${stage} must appear after the previous stage`);
		cursor = at;
	}
	assert.match(PROMPT, /Continue from one stage to the next in this invocation/u);
	assert.match(PROMPT, /do not pause for routine confirmation/u);
});

test("the root cause and its evidence are required", () => {
	assert.match(PROMPT, /Find the mechanism that produces the symptom/u);
	assert.match(PROMPT, /Cite concrete evidence/u);
	assert.match(PROMPT, /hypotheses you ruled out/u);
	assert.match(PROMPT, /verified from what you suspect/u);
	assert.match(PROMPT, /do not guess/u);
});

test("solutions are compared before one is chosen", () => {
	assert.match(PROMPT, /smallest direct fix/u);
	assert.match(PROMPT, /meaningful alternative/u);
	assert.match(PROMPT, /trade-offs/u);
	assert.match(PROMPT, /how you would verify it/u);
	assert.match(PROMPT, /no alternative is credible/u);
});

test("a clear local choice proceeds without asking, while a decision that needs the user asks once", () => {
	assert.match(PROMPT, /Choose the option best supported by evidence/u);
	assert.match(PROMPT, /Continue without asking when the choice is clear and the change is local and reversible/u);
	assert.match(PROMPT, /Ask one specific question and wait only when/u);
	assert.match(PROMPT, /requirements are ambiguous/u);
	assert.match(PROMPT, /requirements conflict/u);
	assert.match(PROMPT, /depends on user preference/u);
	assert.match(PROMPT, /authorization is missing/u);
	assert.match(PROMPT, /material risk/u);
	assert.match(PROMPT, /Do not implement until it is answered/u);
});

test("the chosen fix is implemented and verified end to end", () => {
	assert.match(PROMPT, /Implement the chosen fix/u);
	assert.match(PROMPT, /fails without the fix/u);
	assert.match(PROMPT, /Run the relevant checks/u);
	assert.match(PROMPT, /chosen fix and the alternatives you rejected/u);
	assert.match(PROMPT, /checks you ran and their results/u);
	assert.match(PROMPT, /remaining risks/u);
	assert.match(PROMPT, /Do not claim a check you did not run/u);
});

test("there is no routine confirmation gate before implementation", () => {
	assert.doesNotMatch(PROMPT, /investigation and reporting only/u);
	assert.doesNotMatch(PROMPT, /Only after the user confirms/u);
	assert.doesNotMatch(PROMPT, /ask whether to apply the proposed fix/u);
	assert.doesNotMatch(PROMPT, /A question or a comment on the report is not confirmation/u);
	assert.doesNotMatch(PROMPT, /Do not edit or write files/u);
	assert.doesNotMatch(PROMPT, /Read-only checks and failing tests/u);
});
