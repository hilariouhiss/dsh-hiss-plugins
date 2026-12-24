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

/** A runtime whose activations settle only when the test resolves them. */
function batchRuntime() {
	const attempts = [];
	const pending = new Map();
	return {
		attempts,
		pending,
		async startActivation(request) {
			attempts.push(request);
			if (request.name === "start-fails") throw new Error("capacity exhausted");
			let resolve;
			let reject;
			const result = new Promise((res, rej) => { resolve = res; reject = rej; });
			const name = request.name ?? `agent-${attempts.length}`;
			pending.set(name, { resolve, reject });
			return { name, result, childId: request.childId ?? `child-${attempts.length}`, dispose: async () => {} };
		},
		getProvider: () => ({ continuable: true, capabilities: { agentOptions: true } }),
	};
}

/** A live parent Agent with recorded follow-up and steering calls. */
function liveParent(id = "parent-1", status = "idle") {
	const calls = { followup: [], steer: [] };
	const parent = {
		id,
		status,
		setStatus(next) { parent.status = next; },
		followup(message) { calls.followup.push(message); },
		steer(message) { calls.steer.push(message); },
	};
	return { parent, calls };
}

/** Mount the live wrapper with an agents registry and captured activation results. */
function mountBatch(runtime, path) {
	const agents = new Map();
	const warnings = [];
	let disposeWrapper;
	const ctx = {
		inject(services, callback) {
			if (services.includes("systemPrompt")) return callback({ systemPrompt: { section: () => () => {} }, effect: (fn) => fn() });
			if (services.includes("tools")) return callback({ tools: { guard: () => () => {} }, effect: (fn) => fn() });
			return callback({
				subagents: runtime,
				effect(fn) { disposeWrapper = fn(); return fn(); },
			});
		},
		get(name) {
			if (name === "agents") return { get: (id) => agents.get(id) };
			return undefined;
		},
		on() { return () => {}; },
		effect(fn) { return fn(); },
		logger: { warn: (message) => warnings.push(message) },
	};
	applySubagentDefaults(ctx, { settingsPath: path });
	return { agents, warnings, dispose: () => disposeWrapper?.() };
}

async function resolveActivation(runtime, name, result) {
	runtime.pending.get(name).resolve(result);
	await new Promise((resolve) => setImmediate(resolve));
}

async function rejectActivation(runtime, name, error) {
	runtime.pending.get(name).reject(error);
	await new Promise((resolve) => setImmediate(resolve));
}

function noticeText(message) {
	return message.content.filter((block) => block.type === "text").map((block) => block.text).join("\n");
}

function completed(text) {
	return { output: text === "" ? [] : [{ type: "text", text }], stopReason: "completed" };
}

test("four of five settled children flush together at 80% and the fifth reports directly later", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [] });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	for (let index = 1; index <= 5; index += 1) {
		await runtime.startActivation(spec({ name: `child-${index}`, parent, prompt: [{ type: "text", text: `Task ${index}` }] }));
	}
	assert.ok(runtime.attempts.every((request) => request.delivery === "caller"), "the runtime is told caller delivery so it suppresses per-child parent notices");
	for (let index = 1; index <= 3; index += 1) {
		await resolveActivation(runtime, `child-${index}`, completed(`Result ${index}`));
		assert.equal(calls.followup.length + calls.steer.length, 0, `child-${index} stays held below the share`);
	}
	await resolveActivation(runtime, "child-4", completed("Result 4"));
	assert.equal(calls.followup.length, 1, "the fourth settlement reaches the 80% share");
	assert.equal(calls.steer.length, 0);
	const combined = noticeText(calls.followup[0]);
	for (const index of [1, 2, 3, 4]) {
		assert.ok(combined.indexOf(`child-${index}`) < combined.indexOf(`Result ${index}`), `child-${index} and its result are included`);
	}
	assert.ok(combined.indexOf("child-1") < combined.indexOf("child-4"), "the combined notice preserves start order");
	assert.equal(combined.includes("child-5"), false, "the still-running child is not part of this report");
	await resolveActivation(runtime, "child-5", completed("Result 5"));
	assert.equal(calls.followup.length, 2, "the leftover child reports when it settles");
	const direct = noticeText(calls.followup[1]);
	assert.ok(direct.includes("child-5") && direct.includes("Result 5"));
	assert.equal(direct.includes("child-4"), false, "the direct report contains only the leftover child");
	mounted.dispose();
});

test("a lone child and a 100% group use the same threshold and notice path", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [], subagentReportRatio: 100 });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	await runtime.startActivation(spec({ name: "alone", parent }));
	await resolveActivation(runtime, "alone", completed("Solo result"));
	assert.equal(calls.followup.length, 1);
	assert.match(noticeText(calls.followup[0]), /alone[\s\S]*Solo result/u);
	for (const name of ["first", "second"]) await runtime.startActivation(spec({ name, parent }));
	await resolveActivation(runtime, "first", completed("First result"));
	assert.equal(calls.followup.length, 1, "100% holds the first of two children");
	await resolveActivation(runtime, "second", completed("Second result"));
	assert.equal(calls.followup.length, 2);
	const combined = noticeText(calls.followup[1]);
	assert.ok(combined.includes("first") && combined.includes("second"));
	mounted.dispose();
});

test("a late joiner changes the started total while keeping the group ratio", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [], subagentReportRatio: 80 });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	for (const name of ["alpha", "bravo", "charlie", "delta", "echo"]) await runtime.startActivation(spec({ name, parent }));
	for (const name of ["alpha", "bravo", "charlie"]) await resolveActivation(runtime, name, completed(`${name} result`));
	assert.equal(calls.followup.length, 0);
	await runtime.startActivation(spec({ name: "foxtrot", parent }));
	await resolveActivation(runtime, "delta", completed("delta result"));
	assert.equal(calls.followup.length, 0, "four of six is below 80% after the joiner increases the total");
	await resolveActivation(runtime, "echo", completed("echo result"));
	assert.equal(calls.followup.length, 1, "five of six reaches the share");
	const text = noticeText(calls.followup[0]);
	for (const name of ["alpha", "bravo", "charlie", "delta", "echo"]) assert.ok(text.includes(name), `${name} is in the flushed notice`);
	assert.equal(text.includes("foxtrot"), false);
	await resolveActivation(runtime, "foxtrot", completed("foxtrot result"));
	assert.equal(calls.followup.length, 2);
	assert.ok(noticeText(calls.followup[1]).includes("foxtrot result"));
	mounted.dispose();
});

test("a collecting group keeps its snapshotted ratio while a new group uses the updated value", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [], subagentReportRatio: 80 });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	for (const name of ["alpha", "bravo"]) await runtime.startActivation(spec({ name, parent }));
	await writeSettings(path, { subagents: [], subagentReportRatio: 50 });
	await resolveActivation(runtime, "alpha", completed("alpha result"));
	assert.equal(calls.followup.length, 0, "one of two does not meet the snapshotted 80%");
	await resolveActivation(runtime, "bravo", completed("bravo result"));
	assert.equal(calls.followup.length, 1);
	for (const name of ["charlie", "delta"]) await runtime.startActivation(spec({ name, parent }));
	await resolveActivation(runtime, "charlie", completed("charlie result"));
	assert.equal(calls.followup.length, 2, "a fresh group reads the new 50% ratio");
	assert.ok(noticeText(calls.followup[1]).includes("charlie result"));
	assert.equal(noticeText(calls.followup[1]).includes("delta"), false);
	await resolveActivation(runtime, "delta", completed("delta result"));
	assert.equal(calls.followup.length, 3);
	assert.ok(noticeText(calls.followup[2]).includes("delta result"));
	mounted.dispose();
});

test("one notice builder reports mixed statuses, closing text, structured output, and missing text in start order", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [] });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	for (const name of ["reviewer", "debugger", "silent"]) await runtime.startActivation(spec({ name, parent }));
	await resolveActivation(runtime, "reviewer", {
		output: [{ type: "text", text: "Review complete." }],
		stopReason: "completed",
		structured: { findings: 2, ok: true },
	});
	assert.equal(calls.followup.length, 0);
	await resolveActivation(runtime, "debugger", {
		output: [{ type: "text", text: "Partial test output." }],
		stopReason: "error",
		diagnostic: "Network failed while fetching fixtures.",
	});
	assert.equal(calls.followup.length, 0);
	await resolveActivation(runtime, "silent", { output: [], stopReason: "aborted" });
	assert.equal(calls.followup.length, 1);
	const message = calls.followup[0];
	assert.equal(message.source.kind, "hiss-subagent-batch");
	assert.equal(message.source.form, "notice");
	const text = noticeText(message);
	const reviewerAt = text.indexOf("Background subagent reviewer finished.");
	const debuggerAt = text.indexOf("Background subagent debugger failed before it finished.");
	const silentAt = text.indexOf("Background subagent silent was stopped before it finished.");
	assert.ok(reviewerAt >= 0 && debuggerAt > reviewerAt && silentAt > debuggerAt, "each named child appears in start order with its status");
	assert.ok(text.includes("Review complete."));
	assert.ok(text.includes("Structured result: {\"findings\":2,\"ok\":true}"));
	assert.ok(text.includes("Partial test output."));
	assert.ok(text.includes("Network failed while fetching fixtures."));
	assert.ok(text.includes("It left no closing text."));
	mounted.dispose();
});

test("a rejected activation result is reported beside a successful sibling", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [], subagentReportRatio: 100 });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	for (const name of ["good", "broken"]) await runtime.startActivation(spec({ name, parent }));
	await resolveActivation(runtime, "good", completed("Good result"));
	assert.equal(calls.followup.length, 0);
	await rejectActivation(runtime, "broken", new Error("teardown exploded"));
	assert.equal(calls.followup.length, 1);
	const text = noticeText(calls.followup[0]);
	assert.ok(text.includes("good") && text.includes("Good result"));
	assert.match(text, /Background subagent broken failed: teardown exploded\./u);
	mounted.dispose();
});

test("delivery wakes an idle parent by follow-up and steers an active parent once per report", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [] });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent("parent-1", "running");
	mounted.agents.set(parent.id, parent);
	for (const name of ["first", "second"]) await runtime.startActivation(spec({ name, parent }));
	await resolveActivation(runtime, "first", completed("First result"));
	assert.equal(calls.steer.length, 0);
	await resolveActivation(runtime, "second", completed("Second result"));
	assert.equal(calls.steer.length, 1, "an active parent is steered once with the combined batch");
	assert.equal(calls.followup.length, 0);
	const activeText = noticeText(calls.steer[0]);
	assert.ok(activeText.includes("First result") && activeText.includes("Second result"));
	parent.setStatus("idle");
	await runtime.startActivation(spec({ name: "third", parent }));
	await resolveActivation(runtime, "third", completed("Third result"));
	assert.equal(calls.followup.length, 1, "an idle parent is woken once");
	assert.ok(noticeText(calls.followup[0]).includes("Third result"));
	assert.equal(calls.steer.length, 1);
	mounted.dispose();
});

test("a disposed or replaced parent receives no completion notice", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [] });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const gone = liveParent("gone-parent");
	mounted.agents.set(gone.parent.id, gone.parent);
	for (const name of ["gone-a", "gone-b"]) await runtime.startActivation(spec({ name, parent: gone.parent }));
	await resolveActivation(runtime, "gone-a", completed("A result"));
	mounted.agents.delete(gone.parent.id);
	await resolveActivation(runtime, "gone-b", completed("B result"));
	assert.equal(gone.calls.followup.length + gone.calls.steer.length, 0, "a disposed parent is not woken");
	const original = liveParent("shared-parent");
	const replacement = liveParent("shared-parent");
	mounted.agents.set(original.parent.id, original.parent);
	for (const name of ["old-a", "old-b"]) await runtime.startActivation(spec({ name, parent: original.parent }));
	await resolveActivation(runtime, "old-a", completed("Old A result"));
	mounted.agents.set(replacement.parent.id, replacement.parent);
	await resolveActivation(runtime, "old-b", completed("Old B result"));
	assert.equal(original.calls.followup.length + original.calls.steer.length, 0, "the old parent identity receives nothing");
	assert.equal(replacement.calls.followup.length + replacement.calls.steer.length, 0, "a replacement Agent with the same id receives nothing");
	mounted.dispose();
});

test("failed starts are not buffered and caller-delivered requests pass through unchanged", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [] });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	await assert.rejects(() => runtime.startActivation(spec({ name: "start-fails", parent })), /capacity exhausted/u);
	assert.equal(calls.followup.length + calls.steer.length, 0);
	await runtime.startActivation(spec({ name: "good", parent }));
	await resolveActivation(runtime, "good", completed("Good result"));
	assert.equal(calls.followup.length, 1);
	assert.equal(noticeText(calls.followup[0]).includes("start-fails"), false, "the failed attempt is not part of the report");
	const callerRequest = spec({ name: "caller-owned", parent, delivery: "caller" });
	await runtime.startActivation(callerRequest);
	assert.equal(runtime.attempts.at(-1), callerRequest, "caller delivery reaches the runtime as the same request");
	await resolveActivation(runtime, "caller-owned", completed("Caller result"));
	assert.equal(calls.followup.length, 1, "the plugin sends no notice for caller-delivered work");
	assert.equal(calls.steer.length, 0);
	mounted.dispose();
});

test("unload restores native startup while an intercepted group still reports once", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [] });
	const runtime = batchRuntime();
	const original = runtime.startActivation;
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	for (const name of ["pending-a", "pending-b"]) await runtime.startActivation(spec({ name, parent }));
	await resolveActivation(runtime, "pending-a", completed("Pending A result"));
	assert.equal(calls.followup.length, 0);
	mounted.dispose();
	assert.equal(runtime.startActivation, original, "the original method is restored");
	await runtime.startActivation(spec({ name: "native-child", parent }));
	assert.equal(runtime.attempts.at(-1).delivery, "parent", "new starts after unload use native delivery");
	await resolveActivation(runtime, "pending-b", completed("Pending B result"));
	assert.equal(calls.followup.length, 1, "the intercepted group still reports once after unload");
	const text = noticeText(calls.followup[0]);
	assert.ok(text.includes("Pending A result") && text.includes("Pending B result"));
	assert.equal(text.includes("native-child"), false);
	await resolveActivation(runtime, "native-child", completed("Native result"));
	assert.equal(calls.followup.length, 1, "the native child is no longer owned by the plugin batcher");
});

test("a configured profile still applies its prompt and model when its activation is batched", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { subagents: [{ ...reviewer, tools: "all" }] });
	const runtime = batchRuntime();
	const mounted = mountBatch(runtime, path);
	const { parent, calls } = liveParent();
	mounted.agents.set(parent.id, parent);
	const started = await runtime.startActivation(spec({ name: "reviewer", parent, prompt: [{ type: "text", text: "Do the task." }] }));
	assert.equal(started.name, "reviewer");
	assert.equal(runtime.attempts[0].delivery, "caller");
	assert.deepEqual(runtime.attempts[0].prompt, [{ type: "text", text: "Be rigorous." }, { type: "text", text: "Do the task." }]);
	assert.equal(runtime.attempts[0].agentOptions.provider, "p");
	assert.equal(runtime.attempts[0].agentOptions.model, "m");
	await resolveActivation(runtime, "reviewer", completed("Review complete."));
	assert.equal(calls.followup.length, 1);
	assert.match(noticeText(calls.followup[0]), /reviewer[\s\S]*Review complete\./u);
	mounted.dispose();
});
