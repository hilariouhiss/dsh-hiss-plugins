import test from "node:test";
import assert from "node:assert/strict";
import { INSTALL_COMMAND, adoptionText, workflowPrompt } from "../../lib/openspec/prompt.js";

const CLI = { path: "C:/npm/openspec.cmd" };

test("the missing-CLI section names the install command and forbids doing it", () => {
	const text = adoptionText(undefined);
	assert.match(text, /not installed/u);
	assert.ok(text.includes(INSTALL_COMMAND), "the exact install command is present");
	assert.match(text, /Never install, upgrade, or vendor it yourself/u);
	assert.doesNotMatch(text, /restart DSH/u, "detection refreshes without restarting DSH");
	assert.doesNotMatch(text, /openspec instructions --json/u, "a missing CLI has no workflow to advertise");
});

test("the installed section names the CLI and the workflow entry points", () => {
	const text = adoptionText(CLI);
	assert.ok(text.includes(CLI.path));
	assert.match(text, /openspec instructions --json/u);
	assert.match(text, /openspec list --json/u);
	assert.match(text, /openspec-\*/u);
	assert.match(text, /Never install, upgrade, or initialize OpenSpec/u);
	assert.match(text, /\/openspec <request>/u);
	assert.ok(!text.includes(INSTALL_COMMAND), "an installed CLI needs no install hint");
});

test("a request prompt carries the request, the CLI and the no-install boundary", () => {
	const text = workflowPrompt({ request: "add a login form", cli: CLI });
	assert.match(text, /add a login form/u);
	assert.ok(text.includes(CLI.path));
	assert.match(text, /openspec context --json/u);
	assert.match(text, /openspec instructions --json/u);
	assert.match(text, /ask me before running .openspec init/u);
	assert.match(text, /Do not install or upgrade the CLI/u);
});

test("a bare prompt asks for the state and the next step, then waits", () => {
	const text = workflowPrompt({ request: "", cli: CLI });
	assert.match(text, /Continue the OpenSpec workflow/u);
	assert.match(text, /report the project's OpenSpec state and the next step/u);
	assert.match(text, /Wait for my confirmation/u);
});
