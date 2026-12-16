import test from "node:test";
import assert from "node:assert/strict";
import { WORKFLOW_POLICY, adoptionText, commandPrompt, workflowPrompt } from "../../lib/workflow/policy.js";

const CLI = 'node "C:/pkg/vendor/openspec/bin/openspec.js"';

test("the policy triages intrinsic complexity into three proportional paths", () => {
	for (const path of ["Direct", "Focused", "Full change"]) assert.ok(WORKFLOW_POLICY.includes(path), path);
	assert.match(WORKFLOW_POLICY, /file count or diff size/u);
	assert.match(WORKFLOW_POLICY, /OpenSpec owns.*(spec|design|tasks)/u);
	assert.match(WORKFLOW_POLICY, /smallest sufficient change/u);
	assert.match(WORKFLOW_POLICY, /Do not create a separate plan or specification/u);
});

test("the always-on adoption text names the bundled CLI and stays free of install detection", () => {
	const text = adoptionText(CLI);
	assert.ok(text.includes(CLI));
	assert.match(text, /hiss-workflow/u);
	assert.doesNotMatch(text, /not installed on this machine|npm install -g/u);
});

test("the /openspec instruction selects the full workflow and carries the request", () => {
	const text = workflowPrompt({ request: "add CSV export", cliCommand: CLI });
	assert.match(text, /add CSV export/u);
	assert.ok(text.includes(CLI));
	assert.match(text, /full change|full workflow/iu);
	assert.match(text, /openspec instructions/u);
	assert.match(text, /do not install|never install/iu);
});

test("linked /feat and /fix prompts triage first and preserve the confirmation gate", () => {
	for (const [kind, subject, input] of [["feat", "add CSV export", "add CSV export"], ["fix", "checkout fails", "checkout fails"]]) {
		const text = commandPrompt(kind, input, CLI);
		assert.ok(text.includes(subject));
		assert.ok(text.includes(CLI));
		assert.match(text, /Direct.*Focused.*Full change/su);
		assert.match(text, /simplest sufficient|smallest sufficient|smallest change/u);
		assert.match(text, /confirmation/u);
		assert.match(text, /planning only|investigation and reporting only/u);
	}
	assert.match(commandPrompt("fix", "", CLI), /No symptom was supplied with \/fix/u);
	assert.match(commandPrompt("feat", "", CLI), /No feature was supplied with \/feat/u);
});
