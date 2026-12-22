/**
 * Configured specialist Subagents: model guidance plus profile model, prompt,
 * and unique name applied at the live `subagents` service seam.
 * @module dsh-hiss-plugins/test/subagents
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	SUBAGENT_CATALOG_SECTION,
	applySubagentDefaults,
	deniedToolsForAccess,
	startWithDefaults,
	subagentCatalogText,
	toolAllowedByPreset,
} from "../../lib/subagents/index.js";
import { writeSettings } from "../../lib/setup/settings.js";

const dirs = [];
function workspace() {
	const dir = mkdtempSync(join(tmpdir(), "hiss-subagents-"));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

const reviewer = { name: "reviewer", model: { provider: "p", model: "m" }, tools: "read-only", description: "Review code changes.", prompt: "Be rigorous." };
const tester = { name: "tester", model: null, tools: "read-write", description: "Run tests.", prompt: "" };

function duplicateError() {
	const error = new Error("agent name is already used");
	error.code = "DUPLICATE_AGENT_NAME";
	return error;
}

/** A minimal live subagents service plus its recorded attempts. */
function fakeRuntime(options = {}) {
	const calls = [];
	const runtime = {
		async startActivation(spec) {
			assert.equal(this, runtime, "the original method keeps the service as its receiver");
			calls.push(spec);
			if (options.duplicates?.has(spec.name)) throw duplicateError();
			return { name: spec.name ?? "agent-1" };
		},
		getProvider(name) {
			if (name === "external") return { continuable: false, capabilities: { agentOptions: false } };
			if (name === "bare") return { continuable: true, capabilities: { agentOptions: false } };
			return { continuable: true, capabilities: { agentOptions: true } };
		},
	};
	return { runtime, calls };
}

function spec(overrides = {}) {
	return {
		provider: "spawn",
		label: "Task",
		name: "reviewer",
		prompt: [{ type: "text", text: "Do the task." }],
		parent: {},
		signal: new AbortController().signal,
		delivery: "parent",
		...overrides,
	};
}

test("the catalog lists configured names and descriptions without leaking prompts or models", () => {
	assert.equal(subagentCatalogText({ subagents: [] }), "");
	const text = subagentCatalogText({ subagents: [reviewer, tester] });
	assert.match(text, /native `subagent` tool/u);
	assert.match(text, /`name` argument/u);
	assert.match(text, /`reviewer`: Review code changes\./u);
	assert.match(text, /`tester`: Run tests\./u);
	assert.ok(!text.includes("Be rigorous."), "the purpose prompt stays private to the child");
	assert.ok(!text.includes("provider"), "the model override stays private to the plugin");
});

test("a selected profile prepends its prompt and applies its model over the request options", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [reviewer] });
	const { runtime, calls } = fakeRuntime();
	const request = spec({ agentOptions: { provider: "parent", model: "parent-model", reasoningEffort: "high", maxTokens: 123 } });
	await startWithDefaults(runtime, runtime.startActivation, request, path);
	assert.deepEqual(calls[0].prompt, [
		{ type: "text", text: "Be rigorous." },
		{ type: "text", text: "Do the task." },
	]);
	assert.deepEqual(calls[0].agentOptions, { provider: "p", model: "m", reasoningEffort: undefined, maxTokens: 123 });
	assert.equal(calls[0].name, "reviewer");
	assert.deepEqual(request.prompt, [{ type: "text", text: "Do the task." }], "the caller's array is untouched");
});

test("a profile without a model or prompt leaves those fields alone", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [tester, { ...reviewer, prompt: "", model: null }] });
	const { runtime, calls } = fakeRuntime();
	const options = { provider: "host", model: "default" };
	const request = spec({ name: "tester", agentOptions: options });
	await startWithDefaults(runtime, runtime.startActivation, request, path);
	assert.equal(calls[0].agentOptions, options);
	assert.deepEqual(calls[0].prompt, request.prompt);
	assert.equal(calls[0].name, "tester");
});

test("a provider without agentOptions capability keeps the profile name and prompt but not the model", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [reviewer] });
	const { runtime, calls } = fakeRuntime();
	await startWithDefaults(runtime, runtime.startActivation, spec({ provider: "bare", agentOptions: { provider: "parent", model: "m" } }), path);
	assert.deepEqual(calls[0].agentOptions, { provider: "parent", model: "m" });
	assert.equal(calls[0].prompt[0].text, "Be rigorous.");
});

test("unconfigured, generic, and empty-name requests pass through unchanged", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [reviewer] });
	const { runtime, calls } = fakeRuntime();
	const generic = spec({ name: "generic" });
	await startWithDefaults(runtime, runtime.startActivation, generic, path);
	assert.equal(calls[0], generic);
	const unnamed = spec({ name: undefined });
	await startWithDefaults(runtime, runtime.startActivation, unnamed, path);
	assert.equal(calls[1], unnamed);
	const other = spec({ name: "reviewer-2" });
	await startWithDefaults(runtime, runtime.startActivation, other, path);
	assert.equal(calls[2], other);
});

test("duplicate profile names retry with suffixes while other errors propagate", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [reviewer] });
	const { runtime, calls } = fakeRuntime({ duplicates: new Set(["reviewer", "reviewer-2"]) });
	const started = await startWithDefaults(runtime, runtime.startActivation, spec(), path);
	assert.equal(started.name, "reviewer-3");
	assert.deepEqual(calls.map((entry) => entry.name), ["reviewer", "reviewer-2", "reviewer-3"]);
	assert.equal(calls.at(-1).agentOptions.provider, "p");

	const longBase = "a".repeat(32);
	await writeSettings(path, { subagents: [{ ...reviewer, name: longBase }] });
	const longRuntime = fakeRuntime({ duplicates: new Set([longBase]) });
	const longStarted = await startWithDefaults(longRuntime.runtime, longRuntime.runtime.startActivation, spec({ name: longBase }), path);
	assert.equal(longStarted.name, `${"a".repeat(30)}-2`);
	assert.equal(longRuntime.calls.at(-1).name.length, 32);

	let attempts = 0;
	const error = Object.assign(new Error("capacity"), { code: "ACTIVATION_LIMIT_REACHED" });
	const failing = {
		async startActivation() {
			attempts += 1;
			throw error;
		},
		getProvider: () => ({ continuable: true, capabilities: { agentOptions: true } }),
	};
	await assert.rejects(() => startWithDefaults(failing, failing.startActivation, spec(), path), (thrown) => thrown === error);
	assert.equal(attempts, 1);
});

test("each delegation reads the latest saved profiles", async () => {
	const path = join(workspace(), "settings.json");
	const { runtime, calls } = fakeRuntime();
	await writeSettings(path, { subagents: [reviewer] });
	await startWithDefaults(runtime, runtime.startActivation, spec(), path);
	await writeSettings(path, { subagents: [{ ...reviewer, model: { provider: "q", model: "n" }, prompt: "Updated." }] });
	await startWithDefaults(runtime, runtime.startActivation, spec(), path);
	assert.equal(calls[0].agentOptions.provider, "p");
	assert.equal(calls[0].prompt[0].text, "Be rigorous.");
	assert.equal(calls[1].agentOptions.provider, "q");
	assert.equal(calls[1].prompt[0].text, "Updated.");
});

test("mounting registers the catalog section and wraps the live service", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [reviewer] });
	const { runtime, calls } = fakeRuntime();
	const effects = [];
	const sections = [];
	const injected = [];
	const guards = [];
	const original = runtime.startActivation;
	const ctx = {
		inject(services, callback) {
			injected.push(services.join(","));
			if (services.includes("systemPrompt")) {
				return callback({
					systemPrompt: {
						section(definition) {
							sections.push(definition);
							return () => {};
						},
					},
					effect(callback) {
						effects.push("catalog");
						return callback();
					},
				});
			}
			if (services.includes("tools")) {
				return callback({
					tools: {
						guard(guard) {
							guards.push(guard);
							return () => {};
						},
					},
					effect(callback) {
						effects.push("guard");
						return callback();
					},
				});
			}
			return callback({
				subagents: runtime,
				effect(callback) {
					effects.push("wrapper");
					return callback();
				},
			});
		},
		on() {
			return () => {};
		},
		effect(callback) {
			effects.push("mask-cleanup");
			return callback();
		},
	};
	applySubagentDefaults(ctx, { settingsPath: path });
	assert.deepEqual(injected, ["systemPrompt", "tools", "subagents"]);
	assert.deepEqual(effects, ["catalog", "guard", "mask-cleanup", "wrapper"]);
	assert.equal(guards.length, 1);
	assert.equal(sections.length, 1);
	assert.equal(sections[0].name, SUBAGENT_CATALOG_SECTION);
	assert.equal(sections[0].order, 9);
	assert.equal(sections[0].interpolate, false);
	assert.match(sections[0].text(), /`reviewer`: Review code changes\./u);
	await writeSettings(path, { subagents: [tester] });
	assert.match(sections[0].text(), /`tester`: Run tests\./u, "prompt text follows saved changes");
	assert.ok(!sections[0].text().includes("`reviewer`"));
	await writeSettings(path, { subagents: [reviewer] });
	const started = await runtime.startActivation(spec());
	assert.equal(started.name, "reviewer");
	assert.equal(calls[0].prompt[0].text, "Be rigorous.");
	assert.notEqual(runtime.startActivation, original);
});

test("unloading the wrapper effect restores the previous method", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [reviewer] });
	const original = async function (request) { return { original: request.name }; };
	const runtime = { startActivation: original, getProvider: () => ({ continuable: true, capabilities: { agentOptions: true } }) };
	let dispose;
	const ctx = {
		inject(services, callback) {
			if (services.includes("systemPrompt")) {
				return callback({ systemPrompt: { section: () => () => {} }, effect: (fn) => fn() });
			}
			if (services.includes("tools")) {
				return callback({ tools: { guard: () => () => {} }, effect: (fn) => fn() });
			}
			callback({
				subagents: runtime,
				effect(callback) {
					dispose = callback();
				},
			});
		},
		on() {
			return () => {};
		},
	};
	applySubagentDefaults(ctx, { settingsPath: path });
	assert.notEqual(runtime.startActivation, original);
	assert.equal((await runtime.startActivation(spec())).original, "reviewer");
	dispose();
	assert.equal(runtime.startActivation, original);
});

test("a profile without the subagents or systemPrompt service still loads", () => {
	assert.doesNotThrow(() => applySubagentDefaults({}));
	assert.doesNotThrow(() => applySubagentDefaults({ inject() {} }));
});

test("tool access presets classify read, write, shell, web, and other tools", () => {
	const allowed = (preset, names) => names.filter((name) => toolAllowedByPreset(preset, name));
	const sample = ["read", "grep", "glob", "write", "edit", "apply_patch", "bash", "pwsh", "web_search", "web_fetch", "subagent", "workflow", "mcp__matlab__evaluate_matlab_code"];
	assert.deepEqual(allowed("read-only", sample), ["read", "grep", "glob"]);
	assert.deepEqual(allowed("read-only-web", sample), ["read", "grep", "glob", "web_search", "web_fetch"]);
	assert.deepEqual(allowed("read-write", sample), ["read", "grep", "glob", "write", "edit", "apply_patch", "bash", "pwsh"]);
	assert.deepEqual(allowed("read-write-web", sample), ["read", "grep", "glob", "write", "edit", "apply_patch", "bash", "pwsh", "web_search", "web_fetch"]);
	assert.deepEqual(allowed("all", sample), sample);
	assert.deepEqual(deniedToolsForAccess("all", sample), []);
	const deny = deniedToolsForAccess("read-only", ["read", "custom_mcp", "run_code"]);
	assert.ok(deny.includes("write") && deny.includes("bash") && deny.includes("web_search") && deny.includes("subagent"));
	assert.ok(deny.includes("custom_mcp"), "unknown tools default to denied under restricted presets");
	assert.ok(!deny.includes("read") && !deny.includes("run_code"));
});

test("a restricted profile limits its child's visible tools and guards calls", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [reviewer] });
	const calls = [];
	const agents = new Map();
	const listeners = {};
	const restrictions = [];
	const guards = [];
	let restrictionDisposed = 0;
	const available = [
		{ name: "read" }, { name: "grep" }, { name: "write" }, { name: "bash" },
		{ name: "web_search" }, { name: "subagent" }, { name: "custom_mcp" },
	];
	const runtime = {
		async startActivation(request) {
			calls.push(request);
			const agent = {
				id: request.childId,
				ctx: {
					tools: {
						getAll: () => available,
						restrict(filter) {
							restrictions.push(filter);
							return () => { restrictionDisposed += 1; };
						},
					},
				},
			};
			agents.set(request.childId, agent);
			for (const listener of listeners["agent/created"] ?? []) listener({ agent });
			return { name: request.name, childId: request.childId };
		},
		getProvider: () => ({ continuable: true, capabilities: { agentOptions: true } }),
	};
	const warnings = [];
	const injected = [];
	const effects = [];
	const ctx = {
		inject(services, callback) {
			injected.push(services.join(","));
			if (services.includes("systemPrompt")) {
				return callback({ systemPrompt: { section: () => () => {} }, effect: (fn) => fn() });
			}
			if (services.includes("tools")) {
				return callback({
					tools: { guard(guard) { guards.push(guard); return () => {}; } },
					effect: (fn) => fn(),
				});
			}
			return callback({ subagents: runtime, effect: (fn) => fn() });
		},
		get(name) {
			if (name === "agents") return { get: (id) => agents.get(id) };
			if (name === "tools") return { getAll: () => available };
			return undefined;
		},
		on(event, listener) {
			(listeners[event] ??= []).push(listener);
			return () => {};
		},
		effect(fn, name) {
			effects.push(name);
			return fn();
		},
		logger: { warn: (message) => warnings.push(message) },
	};
	applySubagentDefaults(ctx, { settingsPath: path });
	assert.deepEqual(injected, ["systemPrompt", "tools", "subagents"]);
	assert.deepEqual(effects, ["hiss-plugins.subagent-tool-masks"]);
	const started = await runtime.startActivation(spec());
	assert.equal(started.name, "reviewer");
	assert.equal(typeof calls[0].childId, "string", "the wrapper reserves the local child id so the mask lands before the first step");
	assert.equal(restrictions.length, 1);
	const deny = restrictions[0].deny;
	for (const name of ["write", "edit", "bash", "pwsh", "web_search", "subagent", "workflow", "custom_mcp"]) {
		assert.ok(deny.includes(name), `${name} is denied for a read-only profile`);
	}
	for (const name of ["read", "grep", "glob", "run_code"]) assert.ok(!deny.includes(name), `${name} stays allowed or is reserved`);
	const agent = agents.get(calls[0].childId);
	assert.equal(guards[0]({ agent, name: "read" }), undefined);
	assert.equal(guards[0]({ agent, name: "write" }).info.code, "SUBAGENT_TOOL_UNAVAILABLE");
	assert.equal(guards[0]({ agent: { id: "other" }, name: "write" }), undefined);
	for (const dispose of listeners["agent/disposed"] ?? []) dispose({ agent });
	assert.equal(restrictionDisposed, 1);
	assert.equal(warnings.length, 0);
});
