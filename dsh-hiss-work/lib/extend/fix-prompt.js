/**
 * The `hiss-fix` automatic skill instruction: locate the root cause with evidence,
 * explore solutions, choose one autonomously when the decision is clear, then
 * implement and verify. `/fix` itself uses the unified prompt in
 * `lib/workflow/policy.js`, so this module only builds the model-invocable skill.
 *
 * Kept free of host imports so the text is testable under this repo's own
 * `node --test` (the same split `lib/extend/init-prompt.js` uses).
 *
 * @module dsh-hiss-work/extend/fix-prompt
 */

/** The staged fix procedure the automatic model skill follows. */
const FIX_STAGES = [
	"## 1. Locate the root cause",
	"- Restate the symptom and reproduce it, or state what evidence stands in for reproduction.",
	"- Trace the code path the symptom crosses: the implementation, its callers, the tests, the configuration, and the relevant logs or errors.",
	"- Find the mechanism that produces the symptom, not the place where it surfaces.",
	"- Cite concrete evidence: file paths with line numbers, command output, or test names.",
	"- Name the hypotheses you ruled out and why, and separate what you verified from what you suspect.",
	"- If the evidence is insufficient, say exactly what is missing and ask; do not guess.",
	"",
	"## 2. Explore solutions",
	"- Once the cause is evidenced, list the smallest direct fix for it and any meaningful alternative, or say why no alternative is credible.",
	"- For each option, state what changes, its trade-offs and risks, and how you would verify it.",
	"- Favor the smallest sufficient change. Do not add speculative abstractions or dependencies.",
	"",
	"## 3. Choose a solution",
	"- Choose the option best supported by evidence, preferring the smallest sufficient fix, and record why the others were rejected.",
	"- Continue without asking when the choice is clear and the change is local and reversible.",
	"- Ask one specific question and wait only when scope or requirements are ambiguous, requirements conflict, the trade-off depends on user preference, authorization is missing, or the change carries material risk. Do not implement until it is answered.",
	"",
	"## 4. Implement and verify",
	"- Implement the chosen fix and change only what the cause requires. Where behavior changes, add or update a regression test that fails without the fix before implementing it.",
	"- Run the relevant checks and confirm the original symptom is fixed without regressions. Do not claim a check you did not run.",
	"- Report the symptom and root cause with evidence, the chosen fix and the alternatives you rejected, the files changed, the checks you ran and their results, and any remaining risks or uncovered cases.",
];

/**
 * Build the model-invocable `hiss-fix` workflow skill for a natural-language request.
 *
 * @returns {string} the automatic fix workflow instruction.
 */
export function buildFixSkill() {
	return [
		"Use when the user asks to diagnose or fix a bug, failure, or regression. Treat the user's request and conversation as the bug report.",
		"Follow the stages below end to end.",
		"The unified workflow is always active: classify intrinsic complexity first (Direct, Focused, Full change) and let OpenSpec own Full-change artifacts and its confirmation or new-request apply boundary.",
		"If no problem is clear, ask the user for the failing behavior, the expected behavior, and the reproduction, then stop and wait.",
		"",
		...FIX_STAGES,
	].join("\n");
}
