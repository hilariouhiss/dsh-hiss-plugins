import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { apply, inject, name } from "../lib/index.js";
import { CONVENTIONAL_COMMITS_RULE, KEEP_A_CHANGELOG_RULE } from "../lib/conventions/rules.js";

const ALL_COMMANDS = ["feat", "fix", "hiss", "init", "ponytail", "review", "workflow"];

function capturesOf() {
	return {
		sections: [],
		commands: [],
		skills: [],
		routes: [],
		mcpRegistrations: [],
		toolGuards: [],
		ensured: [],
		listeners: [],
		effects: [],
		injected: [],
		rootPlugins: [],
		isolated: [],
		realmMounts: [],
		logs: [],
	};
}

/** A fake host with every service the bundle can use; `omit` removes optional services. */
function makeHost(options = {}) {
	const omit = new Set(options.omit ?? []);
	const calls = capturesOf();
	const services = {};
	const add = (serviceName, service) => {
		if (!omit.has(serviceName)) services[serviceName] = service;
	};
	add("systemPrompt", { section(entry) { calls.sections.push(entry); return () => {}; } });
	add("commands", { register(definition) { calls.commands.push(definition); return () => {}; } });
	add("skills", {
		register(skill) {
			calls.skills.push(skill);
			return () => {};
		},
		async get() {
			return undefined;
		},
	});
	add("workingDirectory", {
		async ensure(agent, signal) {
			calls.ensured.push([agent, signal]);
			return "C:/ws";
		},
	});
	add("webServer", { register(route) { calls.routes.push(route); return () => {}; } });
	add("agents", { list() { return []; }, get() { return undefined; } });
	add("shell", { resolve() { throw new Error("not called at mount"); }, execute: async () => ({}) });
	add("sandboxPolicy", { resolve() { return undefined; } });
	add("tools", {
		guard(guard) {
			calls.toolGuards.push(guard);
			return () => {};
		},
		getAll() { return []; },
		restrict() { return () => {}; },
	});
	add("subagents", { startActivation: async () => ({}) });
	add("mcpManager", {
		register(serverName, entry) {
			calls.mcpRegistrations.push({ serverName, entry });
			return () => {};
		},
	});
	add("workspaceRegistry", { list() { return []; }, get() { return undefined; } });

	const realmFor = (path) => ({
		isolate(isolatedName) {
			calls.isolated.push([...path, isolatedName]);
			return realmFor([...path, isolatedName]);
		},
		plugin(plugin, config) {
			calls.realmMounts.push({ plugin, config, path });
			return { dispose() {} };
		},
	});
	const ctx = {
		...services,
		inject(names, callback) {
			calls.injected.push(names);
			if (names.every((serviceName) => services[serviceName] !== undefined)) callback(ctx);
		},
		get(serviceName) {
			return services[serviceName];
		},
		on(event, listener, onOptions) {
			calls.listeners.push({ event, listener, onOptions });
			return () => {};
		},
		once(event, listener, onOptions) {
			calls.listeners.push({ event, listener, onOptions });
			return () => {};
		},
		effect(execute, label) {
			calls.effects.push(label);
			return execute();
		},
		plugin(plugin, config) {
			calls.rootPlugins.push({ plugin, config });
			return { dispose() {} };
		},
		isolate(isolatedName) {
			calls.isolated.push([isolatedName]);
			return realmFor([isolatedName]);
		},
		logger: {
			info(line) { calls.logs.push(["info", line]); },
			warn(line) { calls.logs.push(["warn", line]); },
			debug(line) { calls.logs.push(["debug", line]); },
		},
	};
	return { ctx, calls, services };
}

/** Run a callback on Windows with a resolvable Git Bash path. */
function withResolvedGitBash(callback) {
	const previousPlatform = Object.getOwnPropertyDescriptor(process, "platform");
	const previousEnv = process.env.DSH_GIT_BASH;
	const directory = mkdtempSync(join(tmpdir(), "hiss-index-"));
	const bash = join(directory, "bash.exe");
	writeFileSync(bash, "");
	process.env.DSH_GIT_BASH = bash;
	Object.defineProperty(process, "platform", { ...previousPlatform, value: "win32" });
	try {
		return callback();
	} finally {
		Object.defineProperty(process, "platform", previousPlatform);
		if (previousEnv === undefined) delete process.env.DSH_GIT_BASH;
		else process.env.DSH_GIT_BASH = previousEnv;
		rmSync(directory, { recursive: true, force: true });
	}
}

/** Run a callback with an empty temporary home so default-on settings are deterministic. */
function withIsolatedHome(callback) {
	const home = mkdtempSync(join(tmpdir(), "hiss-index-home-"));
	const previousHome = process.env.HOME;
	const previousProfile = process.env.USERPROFILE;
	process.env.HOME = home;
	process.env.USERPROFILE = home;
	try {
		return callback(home);
	} finally {
		if (previousHome === undefined) delete process.env.HOME;
		else process.env.HOME = previousHome;
		if (previousProfile === undefined) delete process.env.USERPROFILE;
		else process.env.USERPROFILE = previousProfile;
		rmSync(home, { recursive: true, force: true });
	}
}

const commandNames = (calls) => calls.commands.map((definition) => definition.name).sort();
const skillNames = (calls) => calls.skills.map((skill) => skill.name);
const sectionNames = (calls) => calls.sections.map((section) => section.name);

test("the entry is the dsh-hiss-work plugin with no required injections", () => {
	assert.equal(name, "dsh-hiss-work");
	assert.deepEqual(inject, []);
	assert.equal(typeof apply, "function");
});

test("apply mounts setup, Subagent defaults, CodeGraph, workflow, ponytail, extend, /workflow and the git-bash realm", () => {
	withResolvedGitBash(() => {
		const { ctx, calls, services } = makeHost();
		const originalStartActivation = services.subagents.startActivation;
		const rootShell = ctx.shell;
		apply(ctx);

		// setup: the settings route is mounted on the web server.
		assert.equal(calls.routes.length, 1, "setup mounted its settings route");

		// Subagent defaults: the live service is wrapped and the tool guard installed.
		assert.notEqual(services.subagents.startActivation, originalStartActivation, "Subagent defaults wrapped startActivation");
		assert.equal(calls.toolGuards.length, 1, "the Subagent tool guard is installed");

		// CodeGraph: the bundled MCP server is registered through the manager.
		assert.equal(calls.mcpRegistrations.length, 1, "CodeGraph registered its MCP server");
		assert.equal(calls.mcpRegistrations[0].serverName, "codegraph");

		// Workflow, ponytail, extend and control commands, skills and sections.
		assert.deepEqual(commandNames(calls), ALL_COMMANDS, "all seven host commands are registered");
		assert.equal(commandNames(calls).includes("openspec"), false, "/openspec is not registered");
		const skills = skillNames(calls);
		for (const expected of ["hiss-workflow", "hiss", "ponytail", "hiss-fix", "hiss-feat", "hiss-review", "hiss-init", "simplify"]) {
			assert.ok(skills.includes(expected), `skill ${expected} is registered`);
		}
		const sections = sectionNames(calls);
		assert.ok(sections.includes("hiss-work:workflow"), "workflow registers its prompt section");
		assert.ok(sections.includes("hiss-work:ponytail"), "ponytail registers its prompt section");

		// Git Bash: its own isolated realm mounts the executor and the host bash tool.
		assert.deepEqual(calls.isolated, [["shell"], ["shell", "settings"]], "the runtime realm isolates shell and settings");
		assert.equal(calls.realmMounts.length, 2, "the git-bash realm mounts the executor and the bash tool");
		assert.deepEqual(calls.realmMounts.map((mount) => mount.path), [["shell", "settings"], ["shell", "settings"]]);
		assert.deepEqual(calls.rootPlugins, [], "no feature mounts on the root context");
		assert.equal(ctx.shell, rootShell, "the host's root shell is not replaced");
	});
});

test("apply mounts the convention add-on: both rules, both model-only skills and the hook sync", () => {
	withResolvedGitBash(() => {
		withIsolatedHome(() => {
			const { ctx, calls } = makeHost();
			apply(ctx);

			// Prompt sections: always registered at orders 10 and 11, reading the default-on switches.
			const sections = calls.sections.filter((entry) => entry.name === "hiss-work:conventional-commits" || entry.name === "hiss-work:keep-a-changelog");
			assert.deepEqual(sections.map((entry) => entry.name), ["hiss-work:conventional-commits", "hiss-work:keep-a-changelog"]);
			assert.deepEqual(sections.map((entry) => entry.order), [10, 11]);
			for (const section of sections) {
				assert.equal(section.interpolate, false);
				assert.equal(typeof section.replacement, "string");
				assert.equal(typeof section.retirement, "string");
				assert.equal(typeof section.text, "function");
			}
			// No settings document in the isolated home: both switches default on.
			assert.equal(sections[0].text(), CONVENTIONAL_COMMITS_RULE);
			assert.equal(sections[1].text(), KEEP_A_CHANGELOG_RULE);

			// Skills: both convention skills are plugin-authored and model-only, with no host slash command.
			const skills = skillNames(calls);
			assert.ok(skills.includes("conventional-commits"), "the conventional-commits skill is registered");
			assert.ok(skills.includes("keep-a-changelog"), "the keep-a-changelog skill is registered");
			for (const skill of calls.skills.filter((entry) => entry.name === "conventional-commits" || entry.name === "keep-a-changelog")) {
				assert.equal(skill.source, "plugin");
				assert.deepEqual(skill.invocation, { modelInvocable: true, userInvocable: false });
			}
			assert.equal(calls.commands.some((definition) => definition.name === "conventional-commits" || definition.name === "keep-a-changelog"), false, "no host slash command is added");

			// Lifecycle: each scope holds its effect and the feature subscribes to settings and new agents.
			for (const label of ["hiss-work.conventions-rules", "hiss-work.conventions-skills", "hiss-work.conventions-hooks", "hiss-work.conventions"]) {
				assert.ok(calls.effects.includes(label), `the ${label} effect is registered`);
			}
			assert.ok(calls.listeners.some((entry) => entry.event === "agent/created"), "the catalog refresh listens for new agents");
			assert.deepEqual(calls.logs.filter(([level]) => level === "warn"), [], "mounting with no active agents logs no warning");
		});
	});
});

test("apply mounts the AGENTS.md add-on after the convention add-on", () => {
	withResolvedGitBash(() => {
		withIsolatedHome(() => {
			const { ctx, calls } = makeHost();
			apply(ctx);

			assert.ok(calls.effects.includes("hiss-work.agents-md"), "the AGENTS.md maintenance effect is registered");
			assert.ok(
				calls.effects.indexOf("hiss-work.agents-md") > calls.effects.indexOf("hiss-work.conventions"),
				"AGENTS.md maintenance mounts after the conventions",
			);
			const created = calls.listeners.filter((entry) => entry.event === "agent/created");
			assert.ok(created.length >= 4, "workflow, conventions and AGENTS.md maintenance listen for new agents");
			assert.deepEqual(calls.logs.filter(([level]) => level === "warn"), [], "mounting with no active agents logs no warning");
		});
	});
});

test("a host without a web server loses only the settings route", () => {
	withResolvedGitBash(() => {
		const { ctx, calls } = makeHost({ omit: ["webServer"] });
		apply(ctx);
		assert.equal(calls.routes.length, 0, "no settings route without a web server");
		assert.deepEqual(commandNames(calls), ALL_COMMANDS, "every command still registers");
		assert.ok(skillNames(calls).includes("hiss-workflow"));
		assert.ok(sectionNames(calls).includes("hiss-work:workflow"));
		assert.equal(calls.mcpRegistrations.length, 1, "CodeGraph still registers");
		assert.equal(calls.realmMounts.length, 2, "the git-bash realm still mounts");
	});
});

test("a host without skills loses only the runtime skills and every host command still works", async () => {
	let toggled;
	withResolvedGitBash(() => {
		const { ctx, calls } = makeHost({ omit: ["skills"] });
		apply(ctx);
		assert.equal(calls.skills.length, 0, "no runtime skills are registered");
		assert.deepEqual(commandNames(calls), ALL_COMMANDS, "every host command stays registered");
		assert.equal(calls.routes.length, 1, "the settings route still mounts");
		assert.equal(calls.mcpRegistrations.length, 1, "CodeGraph still registers");
		assert.equal(calls.realmMounts.length, 2, "the git-bash realm still mounts");
		assert.ok(sectionNames(calls).includes("hiss-work:workflow"));
		assert.ok(sectionNames(calls).includes("hiss-work:ponytail"));

		const sent = [];
		const agent = { followup(message) { sent.push(message); } };
		const signal = new AbortController().signal;
		for (const commandName of ["feat", "fix", "hiss", "review"]) {
			const definition = calls.commands.find((entry) => entry.name === commandName);
			const result = definition.handler({ rawInput: commandName === "hiss" ? "" : "add CSV export", agent, signal });
			assert.equal(result.kind, "success", commandName);
		}
		assert.equal(sent.length, 4, "commands still enqueue their prompts without skills");
		assert.ok(sent.some((message) => message.source?.kind === "hiss"), "/hiss hands over the hiss prompt source");
		assert.equal(sent.some((message) => message.source?.kind === "openspec"), false, "the old openspec prompt source is gone");
		const ponytail = calls.commands.find((entry) => entry.name === "ponytail");
		toggled = ponytail.handler({ rawInput: "off", agent, signal });
	});
	assert.deepEqual(await toggled, { kind: "success", text: "Ponytail off." });
});

test("a host without a system prompt loses only the prompt sections", () => {
	withResolvedGitBash(() => {
		const { ctx, calls } = makeHost({ omit: ["systemPrompt"] });
		apply(ctx);
		assert.equal(calls.sections.length, 0, "no prompt sections mount");
		assert.deepEqual(commandNames(calls), ALL_COMMANDS);
		assert.ok(skillNames(calls).includes("hiss-workflow"));
		assert.ok(skillNames(calls).includes("ponytail"));
		assert.equal(calls.routes.length, 1, "the settings route still mounts");
		assert.equal(calls.mcpRegistrations.length, 1, "CodeGraph still registers");
		assert.equal(calls.realmMounts.length, 2, "the git-bash realm still mounts");
	});
});

test("a host without a working directory loses only /init and /workflow", () => {
	withResolvedGitBash(() => {
		const { ctx, calls } = makeHost({ omit: ["workingDirectory"] });
		apply(ctx);
		assert.deepEqual(commandNames(calls), ["feat", "fix", "hiss", "ponytail", "review"]);
		assert.ok(skillNames(calls).includes("hiss-workflow"), "workflow runtime skills still register");
		assert.ok(skillNames(calls).includes("hiss-fix"), "extend automatic skills still register");
		assert.equal(calls.routes.length, 1, "the settings route still mounts");
		assert.equal(calls.mcpRegistrations.length, 1, "CodeGraph still registers");
		assert.equal(calls.realmMounts.length, 2, "the git-bash realm still mounts");
	});
});

test("a host without an MCP manager mounts CodeGraph directly and keeps every other feature", () => {
	withResolvedGitBash(() => {
		const { ctx, calls } = makeHost({ omit: ["mcpManager"] });
		apply(ctx);
		assert.equal(calls.mcpRegistrations.length, 0);
		assert.equal(calls.rootPlugins.length, 1, "CodeGraph falls back to mounting its MCP client plugin");
		assert.deepEqual(commandNames(calls), ALL_COMMANDS);
		assert.equal(calls.routes.length, 1);
		assert.equal(calls.realmMounts.length, 2, "the git-bash realm still mounts");
	});
});
