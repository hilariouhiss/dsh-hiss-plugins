import test from "node:test";
import assert from "node:assert/strict";
import { WORKFLOW_POLICY, adoptionText, commandPrompt, workflowPrompt, workflowSkillText } from "../../lib/workflow/policy.js";
import { initGuidance } from "../../lib/setup/plan.js";

const CLI = 'node "C:/pkg/bin/hiss-cli.js"';

test("the policy triages intrinsic complexity into three proportional paths", () => {
	for (const path of ["Direct", "Focused", "Full change"]) assert.ok(WORKFLOW_POLICY.includes(path), path);
	assert.match(WORKFLOW_POLICY, /file count or diff size/u);
	assert.match(WORKFLOW_POLICY, /OpenSpec owns.*(spec|design|tasks)/u);
	assert.match(WORKFLOW_POLICY, /smallest sufficient change/u);
	assert.match(WORKFLOW_POLICY, /Do not create a separate plan or specification/u);
});

test("the policy routes natural-language intent to matching model-invocable workflows without forcing one", () => {
	assert.match(WORKFLOW_POLICY, /natural-language intent/u);
	assert.match(WORKFLOW_POLICY, /not only from slash commands/u);
	assert.match(WORKFLOW_POLICY, /model-invocable workflow skill/u);
	assert.match(WORKFLOW_POLICY, /load that skill with the `skill` tool/u);
	assert.match(WORKFLOW_POLICY, /without asking the user to type a command/u);
	assert.match(WORKFLOW_POLICY, /Explicit commands and user instructions keep priority/u);
	assert.match(WORKFLOW_POLICY, /Do not force a workflow on ordinary questions/u);
	assert.match(WORKFLOW_POLICY, /no clear match/u);
});

test("the always-on adoption text names the bundled CLI and stays free of install detection", () => {
	const text = adoptionText(CLI);
	assert.ok(text.includes(CLI));
	assert.match(text, /hiss-workflow/u);
	assert.match(text, /hiss-cli \(first-party OpenSpec CLI\) is bundled and pinned/u);
	assert.match(text, /OpenSpec owns exploration/u);
	assert.doesNotMatch(text, /\bopenspec\b/u);
	assert.doesNotMatch(text, /not installed on this machine|npm install -g/u);
});

test("the /hiss instruction selects the full workflow and carries the request", () => {
	const text = workflowPrompt({ request: "add CSV export", cliCommand: CLI });
	assert.match(text, /add CSV export/u);
	assert.ok(text.includes(CLI));
	assert.match(text, /full change|full workflow/iu);
	assert.match(text, /`hiss-cli context --json` and `hiss-cli list --json`/u);
	assert.match(text, /hiss-cli instructions <artifact\|create\|apply\|archive> --change <name> --json/u);
	assert.match(text, /omit `--change` for `create`/u);
	assert.doesNotMatch(text, /instructions --json/u);
	assert.doesNotMatch(text, /`openspec /u);
	assert.doesNotMatch(text, /\/openspec/u);
	assert.match(text, /do not install|never install/iu);
	assert.match(text, /active dsh-hiss-work initialization guidance/u);
	assert.match(text, /if it does not, stop without initializing and ask the user/u);
	assert.doesNotMatch(text, /If the project has no OpenSpec root, stop and ask before initializing/u);
});

test("local workflow skills defer initialization to active setup guidance", () => {
	const text = workflowSkillText(CLI);
	assert.match(text, /active dsh-hiss-work initialization guidance/u);
	assert.match(text, /Do not run `hiss-cli init` unless/u);
	assert.doesNotMatch(text, /`openspec /u);
	assert.doesNotMatch(text, /Never run openspec init or install anything without the user's permission/u);
	assert.match(text, /Never install or upgrade a global CLI/u);
	assert.match(text, /hiss-cli context --json` and `hiss-cli list --json/u);
	assert.match(text, /hiss-cli instructions <artifact\|create\|apply\|archive> --change <name> --json/u);
	assert.match(text, /omit `--change` for `create`/u);
	assert.doesNotMatch(text, /instructions --json/u);
});

test("the policy carries no workflow-inactive branch and names only dsh-hiss-work", () => {
	assert.doesNotMatch(WORKFLOW_POLICY, /inactive|workflow row is off|workflow row is inactive|standalone extend workflow/iu);
	const texts = [
		adoptionText(CLI),
		workflowSkillText(CLI),
		workflowPrompt({ request: "", cliCommand: CLI }),
		commandPrompt("feat", "", CLI),
		commandPrompt("fix", "", CLI),
	];
	for (const text of texts) {
		assert.doesNotMatch(text, /dsh-hiss-plugins/u);
	}
	assert.match(workflowSkillText(CLI), /active dsh-hiss-work initialization guidance/u);
	assert.match(workflowPrompt({ request: "", cliCommand: CLI }), /active dsh-hiss-work initialization guidance/u);
});

test("smart guidance and the /hiss prompt do not demand a second confirmation", () => {
	const smart = initGuidance({ mode: "smart", workflowActive: true });
	const prompt = workflowPrompt({ request: "add CSV export", cliCommand: CLI });
	const combined = `${smart}\n${prompt}`;
	assert.match(smart, /standing permission/u);
	assert.match(smart, /overrides generic instructions to ask before initializing/u);
	assert.match(prompt, /initialize only when the active dsh-hiss-work initialization guidance authorizes it/u);
	assert.doesNotMatch(combined, /If the project has no OpenSpec root, stop and ask before initializing/u);
});

test("unified /fix and /feat prompts stage work end to end and ask only when a choice needs the user", () => {
	const stagesByKind = {
		fix: ["Locate the root cause", "Explore solutions", "Choose a solution", "Implement and verify"],
		feat: ["Understand the request and the code", "Explore designs", "Choose a design", "Implement test-first", "Verify and report"],
	};
	for (const [kind, subject, input] of [["feat", "add CSV export", "add CSV export"], ["fix", "checkout fails", "checkout fails"]]) {
		const text = commandPrompt(kind, input, CLI);
		assert.ok(text.includes(subject));
		assert.ok(text.includes(CLI));
		assert.match(text, /Direct.*Focused.*Full change/su);
		assert.match(text, /simplest sufficient|smallest sufficient|smallest change/u);
		assert.match(text, /Work through these stages in order/u);
		let cursor = -1;
		for (const stage of stagesByKind[kind]) {
			const at = text.indexOf(stage);
			assert.ok(at > cursor, `${kind}: ${stage} must appear after the previous stage`);
			cursor = at;
		}
		assert.match(text, /smallest direct fix|smallest sufficient design/u);
		assert.match(text, /meaningful alternative/u);
		assert.match(text, /Continue without asking when the choice is clear and the change is local and reversible/u);
		assert.match(text, /Ask one specific question and wait only when/u);
		assert.match(text, /scope or requirements are ambiguous/u);
		assert.match(text, /requirements conflict/u);
		assert.match(text, /depends on user preference/u);
		assert.match(text, /authorization is missing/u);
		assert.match(text, /material risk/u);
		assert.match(text, /Do not implement until it is answered/u);
		assert.match(text, /create no durable plan or specification/u);
		assert.match(text, /Complete all stages in this invocation unless a choice needs the user/u);
		assert.match(text, /OpenSpec remains the sole writer/u);
		assert.match(text, /planning and apply boundary/u);
		assert.match(text, /Bundled hiss-cli \(first-party OpenSpec CLI\): /u);
		assert.doesNotMatch(text, /Bundled OpenSpec CLI/u);
		assert.match(text, /pause for the user's confirmation or a new request/u);
		assert.doesNotMatch(text, /planning only|investigation and reporting only/u);
		assert.doesNotMatch(text, /Only after the user confirms|A question or a comment on the (plan|report) is not confirmation/u);
	}
	assert.match(commandPrompt("fix", "", CLI), /No symptom was supplied with \/fix/u);
	assert.match(commandPrompt("feat", "", CLI), /No feature was supplied with \/feat/u);
});
