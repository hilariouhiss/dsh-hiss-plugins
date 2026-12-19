import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { currentWorkflowLink, registerWorkflowLink } from "../../lib/workflow/link.js";
import { apply, inject, name } from "../../lib/workflow/index.js";
import { bundledOpenspec } from "../../lib/workflow/openspec-cli.js";
const portable = (value) => value.replaceAll("\\", "/");

function makeContext() {
	const calls = { sections: [], skills: [], commands: [], disposers: [], effects: [], listeners: [] };
	const ctx = {
		systemPrompt: { section(entry) { calls.sections.push(entry); } },
		skills: { register(skill) { calls.skills.push(skill); const dispose = () => calls.disposers.push(skill.name); return dispose; } },
		commands: { register(definition) { calls.commands.push(definition); } },
		effect(callback) { const dispose = callback(); calls.effects.push(dispose); return dispose; },
		on(event, listener) { calls.listeners.push([event, listener]); },
	};
	return { ctx, calls };
}

test("the merged row declares commands, skills and systemPrompt", () => {
	assert.equal(name, "workflow");
	assert.deepEqual(inject, ["commands", "skills", "systemPrompt"]);
});

test("one apply registers the sole prompt, bundled OpenSpec command and unified skill pack", () => {
	const { ctx, calls } = makeContext();
	apply(ctx);
	assert.equal(calls.sections.length, 1);
	assert.equal(calls.sections[0].name, "workflow:adoption");
	assert.equal(calls.sections[0].order, 5);
	assert.ok(portable(calls.sections[0].text).includes(portable(bundledOpenspec())));
	assert.deepEqual(calls.commands.map((entry) => entry.name), ["openspec"]);
	const names = calls.skills.map((entry) => entry.name);
	for (const expected of ["hiss-workflow", "using-superpowers", "brainstorming", "writing-plans", "executing-plans", "subagent-driven-development", "test-driven-development", "systematic-debugging", "verification-before-completion", "requesting-code-review", "receiving-code-review", "using-git-worktrees", "finishing-a-development-branch", "diagnosing-superpowers", "dispatching-parallel-agents", "writing-skills"]) {
		assert.ok(names.includes(expected), expected);
	}
	assert.equal(new Set(names).size, names.length);
	for (const skill of calls.skills) {
		assert.match(skill.name, /^[a-z0-9-]+$/u);
		assert.ok(skill.description.length > 0, skill.name);
		assert.ok(skill.content.length > 50, skill.name);
	}
	assert.ok(currentWorkflowLink(), "the optional extend link is live while the row is applied");
	assert.equal(calls.effects.length, 1, "the link is owned by a context effect");
	calls.effects[0]();
	assert.equal(currentWorkflowLink(), undefined);
});

test("the /openspec command hands over a full workflow and does not spawn the CLI itself", () => {
	const { ctx, calls } = makeContext();
	apply(ctx);
	try {
		const sent = [];
		const result = calls.commands[0].handler({ rawInput: "  add login  ", agent: { followup(message) { sent.push(message); } } });
		assert.equal(result.kind, "success");
		assert.equal(sent.length, 1);
		assert.equal(sent[0].source.kind, "openspec");
		assert.match(sent[0].content[0].text, /add login/u);
		assert.ok(portable(sent[0].content[0].text).includes(portable(bundledOpenspec())));
	} finally {
		calls.effects[0]();
	}
});

test("registerWorkflowLink returns a removable link and prefers the newest live row", () => {
	const first = registerWorkflowLink({ commandPrompt: () => "first" });
	const second = registerWorkflowLink({ commandPrompt: () => "second" });
	assert.equal(currentWorkflowLink().commandPrompt(), "second");
	second();
	assert.equal(currentWorkflowLink().commandPrompt(), "first");
	first();
	assert.equal(currentWorkflowLink(), undefined);
});

test("planning-chain replacements route to OpenSpec rather than a second plan, while retained methods stay upstream", () => {
	const { ctx, calls } = makeContext();
	apply(ctx);
	try {
		const byName = new Map(calls.skills.map((skill) => [skill.name, skill]));
		for (const name of ["brainstorming", "writing-plans"]) {
			assert.match(byName.get(name).content, /docs\/superpowers\/(specs|plans)/u);
			assert.match(byName.get(name).content, /Do not|do not|sole owner/u);
		}
		assert.match(byName.get("hiss-workflow").content, /Direct.*Focused.*Full change/su);
		assert.match(byName.get("test-driven-development").content, /^# Test-Driven Development/u);
		assert.equal(byName.get("test-driven-development").resourceBase.kind, "directory");
		assert.equal(byName.get("test-driven-development").resourceBase.path.includes("upstream"), true);
	} finally {
		calls.effects[0]();
	}
});

test("apply bundles the complete OpenSpec skill set with the bundled CLI command", () => {
	const { ctx, calls } = makeContext();
	apply(ctx);
	try {
		const expected = [
			"openspec",
			"openspec-explore",
			"openspec-propose",
			"openspec-new-change",
			"openspec-continue-change",
			"openspec-ff-change",
			"openspec-update-change",
			"openspec-apply-change",
			"openspec-verify-change",
			"openspec-sync-specs",
			"openspec-archive-change",
			"openspec-bulk-archive-change",
			"openspec-onboard",
		];
		const byName = new Map(calls.skills.map((skill) => [skill.name, skill]));
		for (const name of expected) assert.ok(byName.has(name), name);
		for (const skill of calls.skills) {
			if (skill.resourceBase === undefined) continue;
			assert.equal(skill.resourceBase.kind, "directory", skill.name);
			assert.equal(typeof skill.resourceBase.path, "string", skill.name);
		}
		const openspecSkills = calls.skills.filter((skill) => skill.source === "bundled-openspec");
		assert.deepEqual(openspecSkills.map((skill) => skill.name).sort(), [...expected].sort());
		for (const skill of openspecSkills) {
			assert.ok(skill.description.length > 20, skill.name);
			assert.ok(skill.content.length > 500, skill.name);
			assert.ok(portable(skill.content).includes(portable(bundledOpenspec())), skill.name);
			assert.match(skill.content, /bundled OpenSpec CLI/iu, skill.name);
			assert.match(skill.content, /PATH/u, skill.name);
			assert.equal(skill.resourceBase.kind, "directory", skill.name);
			assert.equal(skill.resourceBase.path.replaceAll("\\", "/").endsWith(`/openspec-skills/${skill.name}`), true, skill.name);
			assert.equal(skill.path.endsWith("SKILL.md"), true, skill.name);
		}
		const router = byName.get("openspec");
		assert.match(router.content, /openspec-propose/u);
		assert.doesNotMatch(router.content, /\/opsx:/u);
		for (const reference of ["answers.md", "project-config.md", "where-things-stand.md"]) {
			assert.ok(existsSync(join(router.resourceBase.path, "references", reference)), reference);
		}
	} finally {
		calls.effects[0]();
	}
});

test("the enabled workflow row moves project-level managed skills when a session is created", () => {
	const root = mkdtempSync(join(tmpdir(), "hiss-workflow-startup-"));
	try {
		mkdirSync(join(root, ".git"));
		mkdirSync(join(root, ".agents", "skills", "brainstorming"), { recursive: true });
		writeFileSync(join(root, ".agents", "skills", "brainstorming", "SKILL.md"), "project copy");
		mkdirSync(join(root, ".dsh", "skills", "openspec-propose"), { recursive: true });
		writeFileSync(join(root, ".dsh", "skills", "openspec-propose", "SKILL.md"), "generated copy");
		const { ctx, calls } = makeContext();
		apply(ctx);
		try {
			const listener = calls.listeners.find(([event]) => event === "agent/created")?.[1];
			assert.ok(listener, "the row listens for sessions so startup migration does not depend on a command");
			listener({ agent: { session: { header: { cwd: root } } } });
			assert.equal(existsSync(join(root, ".agents/skills/brainstorming")), false);
			assert.equal(existsSync(join(root, ".dsh/skills/openspec-propose")), false);
			assert.ok(existsSync(join(root, ".dsh-hiss-plugins/migration-backup")));
		} finally {
			calls.effects[0]();
		}
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("activating the row also cleans projects of already-active agents", () => {
	const root = mkdtempSync(join(tmpdir(), "hiss-workflow-active-"));
	try {
		mkdirSync(join(root, ".git"));
		mkdirSync(join(root, ".agents", "skills", "openspec"), { recursive: true });
		writeFileSync(join(root, ".agents", "skills", "openspec", "SKILL.md"), "installed copy");
		const { ctx, calls } = makeContext();
		ctx.inject = (services, callback) => {
			assert.deepEqual(services, ["agents"]);
			callback({ agents: { list: () => [{ session: { header: { cwd: root } } }] } });
		};
		apply(ctx);
		try {
			assert.equal(existsSync(join(root, ".agents/skills/openspec")), false);
			assert.ok(existsSync(join(root, ".dsh-hiss-plugins/migration-backup")));
		} finally {
			calls.effects[0]();
		}
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("mounted local skills defer OpenSpec initialization to the active setup guidance", () => {
	const { ctx, calls } = makeContext();
	apply(ctx);
	try {
		const byName = new Map(calls.skills.map((skill) => [skill.name, skill]));
		for (const name of ["hiss-workflow", "brainstorming"]) {
			const content = byName.get(name).content;
			assert.match(content, /active dsh-hiss-plugins initialization guidance/u, name);
			assert.doesNotMatch(content, /Ask before initializing OpenSpec/u, name);
			assert.match(content, /install or upgrade a global CLI|Never install or upgrade a global CLI/u, name);
		}
	} finally {
		calls.effects[0]();
	}
});
