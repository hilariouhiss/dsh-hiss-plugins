import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mountConventions } from "../../lib/conventions/index.js";
import {
	CONVENTIONAL_COMMITS_RULE,
	CONVENTIONAL_COMMITS_SECTION,
	KEEP_A_CHANGELOG_RULE,
	KEEP_A_CHANGELOG_SECTION,
} from "../../lib/conventions/rules.js";
import {
	CONVENTIONAL_COMMITS_SKILL,
	KEEP_A_CHANGELOG_SKILL,
	conventionalCommitsSkill,
	keepAChangelogSkill,
} from "../../lib/conventions/skills.js";
import { notifySettingsChange, readSettingsSync } from "../../lib/setup/settings.js";
import { HOOK_MARKER } from "../../lib/conventions/hooks.js";

const dirs = [];
function tempDir(prefix = "hiss-conventions-") {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

/** A temporary settings document outside the real harness home. */
function tempSettings(initial = {}) {
	const path = join(tempDir("hiss-conv-settings-"), "hiss-work.json");
	writeFileSync(path, JSON.stringify(initial));
	return path;
}

/** Store a settings document, then notify subscribers the way a settings save does. */
function changeSettings(path, settings) {
	writeFileSync(path, JSON.stringify(settings));
	notifySettingsChange(readSettingsSync(path));
}

/** A fake host carrying only the services the conventions feature injects. */
function makeHost(options = {}) {
	const calls = { sections: [], registrations: [], disposals: [], listeners: [], effects: [], cleanups: [], warnings: [], injected: [] };
	const registered = new Map();
	let agents = options.agents ?? [];
	const base = {
		logger: {
			info() {},
			debug() {},
			warn(line) { calls.warnings.push(line); },
			error(line) { calls.warnings.push(line); },
		},
		effect(callback, label) {
			calls.effects.push(label);
			const cleanup = callback();
			if (typeof cleanup === "function") calls.cleanups.push(cleanup);
			return cleanup ?? (() => {});
		},
		on(event, listener) {
			const entry = { event, listener, active: true };
			calls.listeners.push(entry);
			return () => { entry.active = false; };
		},
		inject(names, callback) {
			calls.injected.push(names.join(","));
			const scoped = Object.create(base);
			for (const name of names) {
				if (base[name] !== undefined) Object.defineProperty(scoped, name, { value: base[name], configurable: true, writable: true });
			}
			return callback(scoped);
		},
		systemPrompt: {
			section(definition) {
				const entry = { ...definition, disposed: false };
				calls.sections.push(entry);
				return () => { entry.disposed = true; };
			},
		},
		skills: {
			register(skill) {
				calls.registrations.push(skill.name);
				registered.set(skill.name, skill);
				return () => {
					calls.disposals.push(skill.name);
					registered.delete(skill.name);
				};
			},
		},
		agents: {
			list() { return agents; },
		},
	};
	if (options.effect === false) delete base.effect;
	if (options.on === false) delete base.on;
	return {
		ctx: base,
		calls,
		liveSkills: () => [...registered.keys()].sort(),
		setAgents(next) { agents = next; },
		dispose() {
			for (const cleanup of calls.cleanups.splice(0).reverse()) cleanup();
		},
		fireAgentCreated(agent) {
			for (const entry of calls.listeners.filter((item) => item.event === "agent/created" && item.active)) entry.listener({ agent });
		},
		activeListeners: (event) => calls.listeners.filter((item) => item.event === event && item.active),
	};
}

const agentAt = (cwd) => ({ session: { header: { cwd } } });

/** A fresh temporary git repository. */
function gitRepo() {
	const repo = tempDir("hiss-conv-repo-");
	execFileSync("git", ["init", "-q", repo], { stdio: "ignore" });
	return repo;
}

const hookFile = (repo) => join(repo, ".git", "hooks", "commit-msg");

// --- Skill builders -------------------------------------------------------

test("both builders return model-only plugin skills keyed by their stable names", () => {
	assert.equal(CONVENTIONAL_COMMITS_SKILL, "conventional-commits");
	assert.equal(KEEP_A_CHANGELOG_SKILL, "keep-a-changelog");
	for (const [build, expectedName] of [
		[conventionalCommitsSkill, CONVENTIONAL_COMMITS_SKILL],
		[keepAChangelogSkill, KEEP_A_CHANGELOG_SKILL],
	]) {
		const skill = build();
		assert.equal(skill.name, expectedName);
		assert.equal(skill.source, "plugin");
		assert.deepEqual(skill.invocation, { modelInvocable: true, userInvocable: false });
		assert.deepEqual(Object.keys(skill).sort(), ["content", "description", "invocation", "name", "source"]);
		assert.equal(typeof skill.description, "string");
		assert.match(skill.description, /^Use when /);
		assert.equal(typeof skill.content, "string");
		assert.ok(skill.content.length > 200);
	}
});

test("the conventional-commits skill describes its rules, trigger, validator, hook and switch", () => {
	const skill = conventionalCommitsSkill();
	assert.match(skill.description, /commit messages/i);
	const content = skill.content;
	assert.match(content, /Conventional Commits 1\.0\.0/);
	assert.ok(content.includes("<type>[optional scope][!]: <description>"));
	assert.match(content, /`feat`[^\n]*feature/i);
	assert.match(content, /`fix`[^\n]*bug fix/i);
	for (const type of ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"]) {
		assert.ok(content.includes("`" + type + "`"), `the skill names the ${type} type`);
	}
	assert.match(content, /blank line/i);
	assert.ok(content.includes("BREAKING CHANGE:"));
	assert.ok(content.includes("BREAKING-CHANGE:"));
	assert.match(content, /`!`[^\n]*breaking|breaking[^\n]*`!`/i);
	assert.match(content, /Merge/);
	assert.ok(content.includes("hiss-check commit-msg <file>"));
	assert.ok(content.includes("--json"));
	assert.match(content, /managed[^\n]*commit-msg[^\n]*hook/i);
	assert.ok(content.includes("conventionalCommits"));
	assert.match(content, /on by default/i);
	assert.match(content, /off/i);
	assert.doesNotMatch(content, /\/conventional-commits|\/commit-msg/);
});

test("the keep-a-changelog skill describes its rules, trigger, validator, hook and switch", () => {
	const skill = keepAChangelogSkill();
	assert.match(skill.description, /CHANGELOG\.md/);
	assert.match(skill.description, /release/i);
	const content = skill.content;
	assert.match(content, /Keep a Changelog 1\.1\.0/);
	assert.ok(content.includes("CHANGELOG.md"));
	assert.ok(content.includes("Unreleased"));
	for (const type of ["Added", "Changed", "Deprecated", "Removed", "Fixed", "Security"]) {
		assert.ok(content.includes("`" + type + "`"), `the skill names the ${type} type`);
	}
	assert.ok(content.includes("YYYY-MM-DD"));
	assert.match(content, /ISO/);
	assert.match(content, /newest first/i);
	assert.match(content, /user-visible/i);
	assert.ok(content.includes("hiss-check changelog [path]"));
	assert.ok(content.includes("--json"));
	assert.match(content, /managed[^\n]*commit-msg[^\n]*hook/i);
	assert.match(content, /never requires or validates a changelog/i);
	assert.ok(content.includes("keepAChangelog"));
	assert.match(content, /on by default/i);
	assert.match(content, /off/i);
	assert.doesNotMatch(content, /\/keep-a-changelog|\/changelog/);
});

// --- Prompt sections ------------------------------------------------------

test("prompt sections are registered once with orders 10 and 11 and read settings per assembly", () => {
	const settingsPath = tempSettings({});
	const host = makeHost();
	mountConventions(host.ctx, { settingsPath });

	assert.ok(host.calls.injected.includes("systemPrompt"));
	assert.ok(host.calls.injected.includes("skills"));
	assert.ok(host.calls.injected.includes("agents"));
	const sections = host.calls.sections.filter((entry) => entry.name === CONVENTIONAL_COMMITS_SECTION || entry.name === KEEP_A_CHANGELOG_SECTION);
	assert.deepEqual(sections.map((entry) => entry.name), [CONVENTIONAL_COMMITS_SECTION, KEEP_A_CHANGELOG_SECTION]);
	assert.deepEqual(sections.map((entry) => entry.order), [10, 11]);
	for (const section of sections) {
		assert.equal(section.interpolate, false);
		assert.equal(typeof section.replacement, "string");
		assert.ok(section.replacement.length > 0);
		assert.equal(typeof section.retirement, "string");
		assert.ok(section.retirement.length > 0);
		assert.equal(typeof section.text, "function");
	}
	const [commit, changelog] = sections;

	// No values stored: both switches default on.
	assert.equal(commit.text(), CONVENTIONAL_COMMITS_RULE);
	assert.equal(changelog.text(), KEEP_A_CHANGELOG_RULE);

	// Disabling only conventionalCommits empties only its section on the next assembly.
	writeFileSync(settingsPath, JSON.stringify({ conventionalCommits: false }));
	assert.equal(commit.text(), "");
	assert.equal(changelog.text(), KEEP_A_CHANGELOG_RULE);

	// Disabling only keepAChangelog empties only its section on the next assembly.
	writeFileSync(settingsPath, JSON.stringify({ conventionalCommits: true, keepAChangelog: false }));
	assert.equal(commit.text(), CONVENTIONAL_COMMITS_RULE);
	assert.equal(changelog.text(), "");

	// Both off, then both explicitly on again: no remount needed.
	writeFileSync(settingsPath, JSON.stringify({ conventionalCommits: false, keepAChangelog: false }));
	assert.equal(commit.text(), "");
	assert.equal(changelog.text(), "");
	writeFileSync(settingsPath, JSON.stringify({ conventionalCommits: true, keepAChangelog: true }));
	assert.equal(commit.text(), CONVENTIONAL_COMMITS_RULE);
	assert.equal(changelog.text(), KEEP_A_CHANGELOG_RULE);
	assert.equal(host.calls.sections.length, 2, "the sections are never re-registered");

	host.dispose();
	assert.ok(sections.every((entry) => entry.disposed), "the prompt effects dispose the sections");
});

// --- Skills ---------------------------------------------------------------

test("skills follow the switches live: registered on, disposed off, restored on, without remount", () => {
	const settingsPath = tempSettings({});
	const host = makeHost({ agents: [agentAt(tempDir("hiss-conv-nongit-"))] });
	mountConventions(host.ctx, { settingsPath });

	assert.deepEqual(host.liveSkills(), [CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL]);
	assert.equal(host.calls.effects.length, 4, "one effect for each scope plus the settings subscription");

	// Keep a Changelog off, Conventional Commits on.
	changeSettings(settingsPath, { conventionalCommits: true, keepAChangelog: false });
	assert.deepEqual(host.liveSkills(), [CONVENTIONAL_COMMITS_SKILL]);
	assert.deepEqual(host.calls.disposals, [KEEP_A_CHANGELOG_SKILL]);

	// Both off.
	changeSettings(settingsPath, { conventionalCommits: false, keepAChangelog: false });
	assert.deepEqual(host.liveSkills(), []);
	assert.deepEqual(host.calls.disposals, [KEEP_A_CHANGELOG_SKILL, CONVENTIONAL_COMMITS_SKILL]);
	const registrationsWhileOff = host.calls.registrations.length;

	// A repeated notification with the same switches must not register or dispose again.
	changeSettings(settingsPath, { conventionalCommits: false, keepAChangelog: false });
	assert.equal(host.calls.registrations.length, registrationsWhileOff);
	assert.equal(host.calls.disposals.length, 2);

	// Re-enable both: both come back without remounting.
	changeSettings(settingsPath, { conventionalCommits: true, keepAChangelog: true });
	assert.deepEqual(host.liveSkills(), [CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL]);
	assert.equal(host.calls.registrations.filter((name) => name === CONVENTIONAL_COMMITS_SKILL).length, 2);
	assert.equal(host.calls.registrations.filter((name) => name === KEEP_A_CHANGELOG_SKILL).length, 2);
	assert.equal(host.calls.sections.length, 2, "no remount: the prompt sections stay the same");
	assert.equal(host.calls.effects.length, 4, "no remount: no new effects");
	assert.deepEqual(host.calls.warnings, []);

	host.dispose();
	assert.deepEqual(host.liveSkills(), [], "disposal unregisters every registered skill");
	assert.equal(host.activeListeners("agent/created").length, 0, "disposal unsubscribes listeners");
});

test("an agent/created event refreshes the skill catalog even when no settings notification arrived", () => {
	const settingsPath = tempSettings({});
	const host = makeHost();
	mountConventions(host.ctx, { settingsPath });
	assert.deepEqual(host.liveSkills(), [CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL]);

	writeFileSync(settingsPath, JSON.stringify({ conventionalCommits: false, keepAChangelog: false }));
	host.fireAgentCreated(agentAt(tempDir("hiss-conv-nongit-")));
	assert.deepEqual(host.liveSkills(), []);
	assert.deepEqual(host.calls.disposals, [CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL]);

	writeFileSync(settingsPath, JSON.stringify({ conventionalCommits: true, keepAChangelog: false }));
	host.fireAgentCreated(agentAt(tempDir("hiss-conv-nongit-")));
	assert.deepEqual(host.liveSkills(), [CONVENTIONAL_COMMITS_SKILL]);
	assert.deepEqual(host.calls.warnings, [], "non-git agent directories are skipped silently");
	host.dispose();
});

// --- Managed hook sync ----------------------------------------------------

test("the managed commit-msg hook is synced at mount, on agent creation and on settings changes", () => {
	const settingsPath = tempSettings({});
	const first = gitRepo();
	const second = gitRepo();
	const host = makeHost({ agents: [agentAt(first)] });
	mountConventions(host.ctx, { settingsPath });

	const posixSettingsPath = settingsPath.replace(/\\/g, "/");
	const checkHook = (repo) => {
		const file = hookFile(repo);
		assert.equal(existsSync(file), true, `the hook exists in ${repo}`);
		const script = readFileSync(file, "utf8");
		assert.ok(script.includes(HOOK_MARKER), "the hook carries the managed marker");
		assert.ok(script.includes(posixSettingsPath), "the hook bakes the configured settings path");
		assert.ok(script.includes("hiss-check"), "the hook runs the validator entry point");
	};

	// Mount: agents.list() yields the active agent, whose repository gets the hook.
	checkHook(first);
	assert.equal(existsSync(hookFile(second)), false);

	// New agent: its repository gets the hook with the same settings path.
	host.fireAgentCreated(agentAt(second));
	checkHook(second);

	// Switch conventionalCommits off: the managed hook is removed from every active repository.
	changeSettings(settingsPath, { conventionalCommits: false, keepAChangelog: true });
	assert.equal(existsSync(hookFile(first)), false);
	assert.equal(existsSync(hookFile(second)), false);

	// Switch it back on: the hook returns to every active repository.
	changeSettings(settingsPath, { conventionalCommits: true, keepAChangelog: false });
	checkHook(first);
	checkHook(second);
	assert.deepEqual(host.calls.warnings, []);
	host.dispose();
});

test("a foreign hook is preserved with one warning while non-git directories stay silent", () => {
	const settingsPath = tempSettings({});
	const repo = gitRepo();
	const foreign = hookFile(repo);
	mkdirSync(join(repo, ".git", "hooks"), { recursive: true });
	const foreignBytes = "#!/bin/sh\necho my own hook\n";
	writeFileSync(foreign, foreignBytes);
	const nonGit = tempDir("hiss-conv-nongit-");
	const host = makeHost({ agents: [agentAt(repo), agentAt(nonGit), { session: {} }] });
	mountConventions(host.ctx, { settingsPath });

	assert.equal(readFileSync(foreign, "utf8"), foreignBytes, "the foreign hook bytes are untouched");
	assert.equal(host.calls.warnings.length, 1, "exactly one warning for the foreign hook");
	assert.match(host.calls.warnings[0], /^dsh-hiss-work: /);
	assert.ok(host.calls.warnings[0].includes(repo.replace(/\\/g, "/")) || host.calls.warnings[0].includes(repo));

	// A new agent in another non-git directory adds no warning.
	host.fireAgentCreated(agentAt(tempDir("hiss-conv-nongit-")));
	assert.equal(host.calls.warnings.length, 1);
	assert.equal(readFileSync(foreign, "utf8"), foreignBytes);

	// Switching off leaves the foreign hook in place and never throws.
	changeSettings(settingsPath, { conventionalCommits: false, keepAChangelog: true });
	assert.equal(readFileSync(foreign, "utf8"), foreignBytes);
	assert.ok(host.calls.warnings.length >= 2);
	for (const warning of host.calls.warnings) assert.match(warning, /^dsh-hiss-work: /);
	host.dispose();
});

// --- Hosts without optional services or effects ---------------------------

test("mounting without effect support still registers sections, skills and listeners", () => {
	const settingsPath = tempSettings({});
	const nonGit = tempDir("hiss-conv-nongit-");
	const host = makeHost({ effect: false, agents: [agentAt(nonGit)] });
	assert.doesNotThrow(() => mountConventions(host.ctx, { settingsPath }));
	assert.equal(host.calls.sections.length, 2);
	assert.deepEqual(host.liveSkills(), [CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL]);
	assert.equal(host.activeListeners("agent/created").length, 2, "one root catalog listener and one hook listener");
	assert.deepEqual(host.calls.warnings, []);

	// The settings subscription still works without effect support.
	changeSettings(settingsPath, { conventionalCommits: false, keepAChangelog: false });
	assert.deepEqual(host.liveSkills(), []);
	changeSettings(settingsPath, { conventionalCommits: true, keepAChangelog: true });
	assert.deepEqual(host.liveSkills(), [CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL]);
});

test("mounting on a host without inject or on support stays inert instead of throwing", () => {
	const ctx = { logger: { warn() {} } };
	assert.doesNotThrow(() => mountConventions(ctx, { settingsPath: tempSettings({}) }));

	const noAgentEvents = makeHost({ on: false, agents: [agentAt(tempDir("hiss-conv-nongit-"))] });
	assert.doesNotThrow(() => mountConventions(noAgentEvents.ctx, { settingsPath: tempSettings({}) }));
	assert.equal(noAgentEvents.calls.sections.length, 2);
	assert.deepEqual(noAgentEvents.liveSkills(), [CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL]);

	const noAgentsService = makeHost();
	delete noAgentsService.ctx.agents;
	assert.doesNotThrow(() => mountConventions(noAgentsService.ctx, { settingsPath: tempSettings({}) }));
	assert.equal(noAgentsService.calls.sections.length, 2);
	assert.deepEqual(noAgentsService.liveSkills(), [CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL]);
	noAgentEvents.dispose();
	noAgentsService.dispose();
});
