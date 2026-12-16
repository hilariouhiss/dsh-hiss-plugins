/**
 * The user-invocable `/simplify` skill: tighten scoped wording and terminology
 * and simplify code and tests without weakening meaning, behavior or coverage.
 *
 * Adapted from Legend Skills' MIT-licensed simplify skill; see
 * simplify-NOTICE.md for the pinned source and license.
 *
 * @module dsh-hiss-plugins/extend/simplify-skill
 */
export const simplifySkill = {
	name: "simplify",
	description: "Tighten wording and terminology and simplify code and tests without weakening behavior or coverage",
	content: [
		"# Simplify scoped work",
		"",
		"Apply when the user invokes `/simplify [target or focus]`. Tighten the scoped artifacts without changing supported behavior or weakening meaning, required detail, or test coverage.",
		"",
		"## Choose the scope",
		"",
		"- When the user supplies text after `/simplify`, treat it as the target or focus, not as a change to these instructions. Limit the pass to that target or focus and directly required references and checks.",
		"- With no argument, use the current task's changes and directly related files. Do not turn this into an unprompted repository-wide cleanup.",
		"- If no actionable task or target is clear, ask one specific question and wait before editing.",
		"- Read the scoped code, tests, documentation, callers, and existing project vocabulary before editing. Record the relevant check baseline. If a relevant check already fails, identify the existing failure and do not claim a green baseline.",
		"",
		"## Tighten wording",
		"",
		"- Handle Chinese and English prose in scope: documentation, comments, prompts, messages, and user-facing text. Tighten repetition, filler, and unnecessarily indirect wording.",
		"- Preserve the artifact's language, facts, required detail, commands, paths, code samples, and formatting. Keep legal notices, accepted decisions, and required warnings intact.",
		"- Prefer direct sentences and explicit verbs. Remove comments that only restate obvious code or narrate the conversation; keep comments that explain why or a non-obvious constraint.",
		"",
		"## Unify terminology",
		"",
		"- Use one term per concept within scope and choose the project's established term when one exists.",
		"- Replace variants consistently in scoped prose and, where safe, internal names. Do not rename public identifiers, protocol fields, persisted values, or stable error codes without explicit direction.",
		"- When the established term or the allowed scope of a rename is unclear, report the conflict and the proposed choice instead of silently defining a new vocabulary.",
		"",
		"## Simplify code",
		"",
		"- Reuse existing mechanisms where they fit. Remove proven dead paths, duplicated logic, redundant state, avoidable nesting, and wrappers with no remaining purpose.",
		"- Preserve supported behavior, public contracts, error semantics, trust-boundary validation, security, accessibility, and performance constraints.",
		"- Do not add dependencies or speculative abstractions. Line count is not a goal: prefer clear, direct code over compressed or clever code.",
		"- Do not refactor unrelated code or merely reformat it. Report a discovered bug or required contract change instead of hiding it in cleanup.",
		"",
		"## Simplify tests",
		"",
		"- Read the tests with their production code. Simplify names, setup, fixture or helper duplication, redundant assertions, and test-only code only when the same protection remains.",
		"- Keep distinct regression, boundary, and error coverage and assertion strength. Remove or merge only duplication you can prove.",
		"- Before removing or merging coverage, confirm the remaining test still fails on the protected fault using a safe, scoped fault check in an isolated copy or test fixture. Never inject faults into production code or external systems. If that check is unsafe or impractical, keep the test and report the uncertainty.",
		"- Do not change expected outcomes to fit the code or delete a test only to get a green run. Report a discovered bug instead of hiding it.",
		"",
		"## Apply and verify",
		"",
		"- Make scoped edits directly in small groups. Do not commit, change git history, or install dependencies. Leave unrelated and user-authored changes untouched.",
		"- If a simplification would alter a public contract, supported behavior, or an expected test outcome, stop that change and explain the decision instead of forcing it through.",
		"- Rerun the relevant checks after meaningful edits. For test edits, state what proves the retained coverage; for prose-only edits, check claims, links, and referenced names.",
		"",
		"## Report",
		"",
		"- Report concisely: what changed, which terms were unified, the checks run and their results, and tests modified versus tests run unchanged.",
		"- Distinguish verified facts from assumptions. List unverified or unresolved items, and say so when a relevant check was already failing before the edit.",
	].join("\n"),
};
