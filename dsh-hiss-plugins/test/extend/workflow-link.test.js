import test from "node:test";
import assert from "node:assert/strict";
import { apply } from "../../lib/extend/index.js";
import { registerWorkflowLink } from "../../lib/workflow/link.js";
import { buildReviewPrompt } from "../../lib/extend/review-prompt.js";

function setup() {
	const commands = [];
	const skills = [];
	const ctx = {
		commands: { register(definition) { commands.push(definition); } },
		inject(services, callback) {
			if (services.includes("skills")) callback({ ...ctx, skills: { register(skill) { skills.push(skill); return () => {}; } } });
		},
	};
	apply(ctx);
	const sent = [];
	const agent = { followup(message) { sent.push(message); } };
	const run = (name, input = "") => commands.find((entry) => entry.name === name).handler({ agent, rawInput: input, signal: new AbortController().signal });
	return { run, sent, skills };
}

test("/feat and /fix use the live workflow link while /review stays independent", () => {
	const seen = [];
	const unregister = registerWorkflowLink({ commandPrompt(kind, input) { seen.push([kind, input]); return `linked:${kind}:${input}`; } });
	try {
		const { run, sent } = setup();
		run("feat", "  add export  ");
		run("fix", "  crash on save  ");
		run("review", "HEAD~1..HEAD");
		assert.deepEqual(seen, [["feat", "add export"], ["fix", "crash on save"]]);
		assert.equal(sent[0].content[0].text, "linked:feat:add export");
		assert.equal(sent[1].content[0].text, "linked:fix:crash on save");
		assert.equal(sent[2].content[0].text, buildReviewPrompt("HEAD~1..HEAD"));
	} finally {
		unregister();
	}
});

test("removing the workflow link immediately restores the standalone extend prompts", () => {
	const unregister = registerWorkflowLink({ commandPrompt: () => "linked" });
	const linked = setup();
	linked.run("feat", "add export");
	assert.equal(linked.sent[0].content[0].text, "linked");
	unregister();
	const standalone = setup();
	standalone.run("feat", "add export");
	assert.match(standalone.sent[0].content[0].text, /smallest sufficient design/u);
	assert.match(standalone.sent[0].content[0].text, /do not pause for routine confirmation/u);
	assert.notEqual(standalone.sent[0].content[0].text, "linked");
});

test("the automatic workflow skills are registered whether or not a workflow link exists", () => {
	const standalone = setup();
	const unregister = registerWorkflowLink({ commandPrompt: () => "linked" });
	try {
		const linked = setup();
		assert.deepEqual(linked.skills.map((skill) => skill.name).sort(), ["hiss-feat", "hiss-fix", "hiss-init", "hiss-review", "simplify"]);
	} finally {
		unregister();
	}
	assert.deepEqual(standalone.skills.map((skill) => skill.name).sort(), ["hiss-feat", "hiss-fix", "hiss-init", "hiss-review", "simplify"]);
	assert.equal(standalone.skills.every((skill) => !skill.content.includes("linked")), true);
});
