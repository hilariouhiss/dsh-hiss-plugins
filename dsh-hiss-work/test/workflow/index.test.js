import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as workflowModule from "../../lib/workflow/index.js";
import { mountWorkflow } from "../../lib/workflow/index.js";

const WORKFLOW_SKILLS = [
	"hiss-workflow",
	"using-superpowers",
	"brainstorming",
	"writing-plans",
	"executing-plans",
	"subagent-driven-development",
	"test-driven-development",
	"systematic-debugging",
	"verification-before-completion",
	"requesting-code-review",
	"receiving-code-review",
	"using-git-worktrees",
	"finishing-a-development-branch",
	"diagnosing-superpowers",
	"dispatching-parallel-agents",
	"writing-skills",
];

const HISS_SKILLS = [
	"hiss",
	"hiss-explore",
	"hiss-propose",
	"hiss-new-change",
	"hiss-continue-change",
	"hiss-ff-change",
	"hiss-update-change",
	"hiss-apply-change",
	"hiss-verify-change",
	"hiss-sync-specs",
	"hiss-archive-change",
	"hiss-bulk-archive-change",
	"hiss-onboard",
];

function makeContext(options = {}) {
	const calls = { sections: [], skills: [], commands: [], listeners: [], injected: [], logs: [] };
	const services = {
		systemPrompt: { section(entry) { calls.sections.push(entry); return () => {}; } },
		skills: {
			register(skill) {
				calls.skills.push(skill);
				return () => {};
			},
		},
		commands: { register(definition) { calls.commands.push(definition); } },
	};
	if (options.agents !== undefined) services.agents = options.agents;
	for (const key of options.omit ?? []) delete services[key];
	const logger = options.logger ?? {
		info(line) { calls.logs.push(["info", line]); },
		warn(line) { calls.logs.push(["warn", line]); },
	};
	const ctx = {
		...services,
		inject(names, callback) {
			calls.injected.push(names);
			if (names.every((name) => Object.hasOwn(services, name))) callback({ ...ctx, ...services });
		},
		on(event, listener) { calls.listeners.push([event, listener]); },
		logger,
	};
	return { ctx, calls };
}

/** The backup directory name is owned by the setup rename; accept either spelling here. */
function hasMigrationBackup(root) {
	return [".dsh-hiss-work/migration-backup", ".dsh-hiss-plugins/migration-backup"].some((relative) => existsSync(join(root, relative)));
}

test("the workflow module is a plain mount function with no plugin exports and no link module", () => {
	assert.equal(typeof mountWorkflow, "function");
	assert.equal(workflowModule.mountWorkflow, mountWorkflow);
	for (const key of ["apply", "name", "inject", "registerWorkflowLink", "currentWorkflowLink"]) {
		assert.equal(key in workflowModule, false, key);
	}
	assert.equal(existsSync(new URL("../../lib/workflow/link.js", import.meta.url)), false, "the workflow link is deleted");
});

test("mountWorkflow registers the prompt, hiss command and unified skill pack through their own injections", () => {
	const { ctx, calls } = makeContext();
	mountWorkflow(ctx);
	assert.deepEqual(calls.injected, [["systemPrompt"], ["skills"], ["commands"], ["agents"]]);
	assert.equal(calls.sections.length, 1);
	assert.equal(calls.sections[0].name, "hiss-work:workflow");
	assert.equal(calls.sections[0].order, 5);
	assert.equal(typeof calls.sections[0].text, "string");
	assert.match(calls.sections[0].text, /hiss-workflow/u);
	assert.match(calls.sections[0].text, /hiss-cli/u);
	assert.deepEqual(calls.commands.map((entry) => entry.name), ["hiss"]);
	const names = calls.skills.map((entry) => entry.name);
	for (const expected of [...WORKFLOW_SKILLS, ...HISS_SKILLS]) {
		assert.ok(names.includes(expected), expected);
	}
	assert.equal(new Set(names).size, names.length, "skill names are registered once");
	for (const skill of calls.skills) {
		assert.match(skill.name, /^[a-z0-9-]+$/u);
	}
});

test("the /hiss command hands over a full workflow with the hiss-cli prefix and does not spawn the CLI itself", () => {
	const { ctx, calls } = makeContext();
	mountWorkflow(ctx);
	assert.equal(calls.commands.some((entry) => entry.name === "openspec"), false, "/openspec is not registered");
	assert.match(calls.commands[0].description, /hiss-cli/u);
	assert.doesNotMatch(calls.commands[0].description, /openspec/iu);
	const sent = [];
	const result = calls.commands[0].handler({ rawInput: "  add login  ", agent: { followup(message) { sent.push(message); } } });
	assert.equal(result.kind, "success");
	assert.equal(sent.length, 1);
	assert.equal(sent[0].source.kind, "hiss");
	assert.match(sent[0].content[0].text, /add login/u);
	assert.match(sent[0].content[0].text, /OpenSpec/u);
	assert.match(sent[0].content[0].text, /hiss-cli\.js/u);
});

test("mountWorkflow moves project-level managed skills when a session is created", () => {
	const root = mkdtempSync(join(tmpdir(), "hiss-workflow-startup-"));
	try {
		mkdirSync(join(root, ".git"));
		mkdirSync(join(root, ".agents", "skills", "brainstorming"), { recursive: true });
		writeFileSync(join(root, ".agents", "skills", "brainstorming", "SKILL.md"), "project copy");
		mkdirSync(join(root, ".dsh", "skills", "hiss-propose"), { recursive: true });
		writeFileSync(join(root, ".dsh", "skills", "hiss-propose", "SKILL.md"), "generated copy");
		const { ctx, calls } = makeContext();
		mountWorkflow(ctx);
		const listener = calls.listeners.find(([event]) => event === "agent/created")?.[1];
		assert.ok(listener, "the workflow listens for sessions so startup migration does not depend on a command");
		listener({ agent: { session: { header: { cwd: root } } } });
		assert.equal(existsSync(join(root, ".agents/skills/brainstorming")), false);
		assert.equal(existsSync(join(root, ".dsh/skills/hiss-propose")), false);
		assert.ok(hasMigrationBackup(root), "moved entries land in a migration backup");
		const info = calls.logs.filter(([level]) => level === "info").map(([, line]) => line);
		assert.ok(info.some((line) => /^dsh-hiss-work: moved 2 legacy project skill/u.test(line)), info.join("\n"));
		for (const [, line] of calls.logs) assert.doesNotMatch(line, /dsh-hiss-plugins/u);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("mountWorkflow also cleans projects of already-active agents", () => {
	const root = mkdtempSync(join(tmpdir(), "hiss-workflow-active-"));
	try {
		mkdirSync(join(root, ".git"));
		mkdirSync(join(root, ".agents", "skills", "hiss"), { recursive: true });
		writeFileSync(join(root, ".agents", "skills", "hiss", "SKILL.md"), "installed copy");
		const { ctx, calls } = makeContext({ agents: { list: () => [{ session: { header: { cwd: root } } }] } });
		mountWorkflow(ctx);
		assert.equal(existsSync(join(root, ".agents/skills/hiss")), false);
		assert.ok(hasMigrationBackup(root));
		assert.deepEqual(calls.injected, [["systemPrompt"], ["skills"], ["commands"], ["agents"]]);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("a missing skills service drops only the runtime skills", () => {
	const { ctx, calls } = makeContext({ omit: ["skills"] });
	mountWorkflow(ctx);
	assert.equal(calls.skills.length, 0);
	assert.equal(calls.sections.length, 1, "the prompt section still mounts");
	assert.deepEqual(calls.commands.map((entry) => entry.name), ["hiss"], "/hiss still mounts");
	assert.ok(calls.listeners.some(([event]) => event === "agent/created"), "migration still listens");
});

test("a missing systemPrompt service drops only the prompt section", () => {
	const { ctx, calls } = makeContext({ omit: ["systemPrompt"] });
	mountWorkflow(ctx);
	assert.equal(calls.sections.length, 0);
	assert.ok(calls.skills.length >= WORKFLOW_SKILLS.length + HISS_SKILLS.length);
	assert.deepEqual(calls.commands.map((entry) => entry.name), ["hiss"]);
});

test("a missing commands service drops only /hiss", () => {
	const { ctx, calls } = makeContext({ omit: ["commands"] });
	mountWorkflow(ctx);
	assert.equal(calls.commands.length, 0);
	assert.equal(calls.sections.length, 1);
	assert.ok(calls.skills.length >= WORKFLOW_SKILLS.length + HISS_SKILLS.length);
});
