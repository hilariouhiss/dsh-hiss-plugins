/**
 * The browser half's contract: the module-loader registration, the Plugins-page tab it
 * contributes, and the ordering, refusal and rendering behaviour of that tab.
 * @module dsh-hiss-plugins/test/client
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
/** The registration key: the client module system matches it against the Loader row's package. */
const PACKAGE_ID = "dsh-hiss-plugins";
/** Dictionary namespace the tab registers and binds. */
const NS = "hissPlugins";
/** The four feature rows the tab manages, in the order it lists them. */
const FEATURE_KEYS = ["gitbash", "workflow", "ponytail", "extend"];
/** Refusal codes the page explains in its own words. */
const READ_ONLY_CODES = ["management-required", "unaddressable"];

/** The render pass in flight; the bundle's `require("react")` reaches these hooks. */
let activePass = null;
const react = {
	useState(initial) {
		if (activePass === null) throw new Error("useState called outside a render pass");
		return activePass.useState(initial);
	},
	useEffect(effect, deps) {
		if (activePass === null) throw new Error("useEffect called outside a render pass");
		return activePass.useEffect(effect, deps);
	},
};

/** Elements as plain records, so a test can read the tree a component returned. */
function jsx(type, props, key) {
	return { type, props: key === undefined ? (props ?? {}) : { ...props, key } };
}
const jsxRuntime = { jsx, jsxs: jsx };

let captured;
globalThis.window = { __ModuleLoader__: { load: (record) => { captured = record; } } };
await import("../lib/client.js");

/** Materialize the lazily registered bundle through the client baseline's module table. */
function loadBundle() {
	return captured.factory((specifier) => {
		if (specifier === "react") return react;
		if (specifier === "react/jsx-runtime") return jsxRuntime;
		throw new Error(`the client baseline has no module ${specifier}`);
	});
}

/** One running-profile row as pluginManager/listPlugins reports it, shuffled on purpose. */
const ROWS = [
	{ entryId: "core-tools", moduleName: "@deepseek-ai/dsh-tools", enabled: true, fiberPhase: "active", patchId: "core-tools" },
	{ entryId: "hiss-plugins", moduleName: PACKAGE_ID, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins" },
	{ entryId: "hiss-gitbash", moduleName: `${PACKAGE_ID}/gitbash`, enabled: false, fiberPhase: null, patchId: "dsh-hiss-plugins-gitbash" },
	{ entryId: "hiss-workflow", moduleName: `${PACKAGE_ID}/workflow`, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins-workflow" },
	{ entryId: "hiss-ponytail", moduleName: `${PACKAGE_ID}/ponytail`, enabled: false, fiberPhase: "pending", patchId: "dsh-hiss-plugins-ponytail" },
	{ entryId: "hiss-extend", moduleName: `${PACKAGE_ID}/extend`, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins-extend" },
];

/** What those rows must become: this package's four features, in the tab's fixed order. */
const MAPPED = [
	{ entryId: "hiss-gitbash", key: "gitbash", enabled: false, toggleable: true, reason: undefined },
	{ entryId: "hiss-workflow", key: "workflow", enabled: true, toggleable: true, reason: undefined },
	{ entryId: "hiss-ponytail", key: "ponytail", enabled: false, toggleable: true, reason: undefined },
	{ entryId: "hiss-extend", key: "extend", enabled: true, toggleable: true, reason: undefined },
];

/** A successful read answer. */
function listOk(rows = ROWS) {
	return { ok: true, value: rows };
}

/** A successful change answer. */
function changeOk(application = "applied", error = undefined) {
	return {
		ok: true,
		value: { changed: true, application, stage: "enable", target: "hiss-gitbash", ...(error === undefined ? {} : { error }) },
	};
}

/**
 * Run the bundle's apply against a fake context.
 * @param options - scripted manager answers and the language the bound lookup resolves.
 * @returns the recorded calls, the inject face and the registered component.
 */
function applyBundle(options = {}) {
	const list = options.list ?? (() => listOk());
	const setEnabled = options.setEnabled ?? (() => changeOk());
	const calls = { effects: [], injected: [], slotReturns: [], optionalInjected: [], registered: [], definitions: [], toggled: [], listed: 0, dictionaries: null, catalogCalls: 0 };
	const manager = {
		async listPlugins() {
			calls.listed += 1;
			return list();
		},
		async setPluginEnabled(entryId, enabled) {
			calls.toggled.push([entryId, enabled]);
			return setEnabled(entryId, enabled);
		},
	};
	const language = options.language ?? "en";
	const ctx = {
		effect(callback, name) {
			calls.effects.push(name);
			return callback();
		},
		locale: {
			register(namespace, dictionaries) {
				calls.dictionaries = { namespace, dictionaries };
				return () => {};
			},
			bind(namespace) {
				return (key, params) => {
					assert.equal(namespace, NS);
					const text = calls.dictionaries?.dictionaries?.[language]?.[key];
					assert.equal(typeof text, "string", `dictionary key ${key} is missing`);
					return params === undefined ? text : text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
				};
			},
			resolveText(value) {
				return typeof value === "string" ? value : String(value?.en ?? value);
			},
			getSnapshot() {
				return { active: language };
			},
		},
		slots: {
			inject(name, callback) {
				calls.injected.push(name);
				const result = callback();
				calls.slotReturns.push(result);
				return result;
			},
			register(registration, component) {
				calls.registered.push({ registration, component });
				return () => {};
			},
		},
		uiConversation: {
			events: {
				register(definition) {
					calls.definitions.push(definition);
					return () => {};
				},
			},
		},
		remote: {
			pluginManager: manager,
			models: {
				async catalog() {
					calls.catalogCalls += 1;
					return typeof options.catalog === "function" ? options.catalog() : options.catalog ?? { ok: true, value: { groups: [], failures: [] } };
				},
			},
		},
		inject(services, callback) {
			calls.optionalInjected.push(services.join(","));
			return callback(ctx);
		},
		logger: { error() {}, warn() {}, info() {} },
	};
	const exported = loadBundle();
	exported.apply(ctx);
	return { calls };
}

/** The Plugins-page tab registration; the bundle also contributes a chat node renderer. */
function tabOf(calls) {
	return calls.registered.find((entry) => entry.registration.name === "plugins.tab");
}

/** The inject face the tab registration exposes. */
function faceOf(calls) {
	const { registration } = tabOf(calls);
	return registration.inject();
}

/** The bundle settings page registration. */
function settingsOf(calls) {
	return calls.registered.find((entry) => entry.registration.name === "settings.section");
}

/** Flatten a stub tree into its element records and text leaves. */
function flatten(node) {
	if (Array.isArray(node)) return node.flatMap(flatten);
	if (node === null || node === undefined || typeof node === "boolean") return [];
	if (typeof node === "object") {
		if (typeof node.type === "function") return flatten(node.type(node.props));
		return [node, ...flatten(node.props?.children)];
	}
	return [node];
}

/** The text a stub tree renders, joined for one assertion. */
function textOf(tree) {
	return flatten(tree).filter((node) => typeof node === "string").join(" ");
}

/** Mount the tab with the props a slot renderer passes: the inject face plus the owner props. */
function mount(calls) {
	const { registration, component } = tabOf(calls);
	return mountComponent(component, { ...registration.inject(), install() {}, openPackage() {} });
}

/** Mount the settings page with one scripted answer per host call. */
function mountSettings(calls, overrides = {}) {
	const { registration, component } = settingsOf(calls);
	const base = {
		t: registration.inject().t,
		load: async () => ({ initMode: "smart" }),
		save: async () => ({ initMode: "smart" }),
		loadGlobalRules: async () => ({ content: "old global", storePath: "C:/home/.dsh/hiss-rules.json" }),
		saveGlobalRules: async (content) => ({ content, storePath: "C:/home/.dsh/hiss-rules.json" }),
		loadWorkspaces: async () => ({ workspaces: [
			{ id: "w1", title: "Repo", path: "C:/repo" },
			{ id: "w2", title: "Other", path: "C:/other" },
		] }),
		loadProjectRules: async (workspaceId) => ({
			content: workspaceId === "w1" ? "old project" : "other project",
			storePath: "C:/home/.dsh/hiss-rules.json",
			workspace: { id: workspaceId, title: workspaceId === "w1" ? "Repo" : "Other", path: workspaceId === "w1" ? "C:/repo" : "C:/other" },
		}),
		saveProjectRules: async (workspaceId, content) => ({
			content,
			storePath: "C:/home/.dsh/hiss-rules.json",
			workspace: { id: workspaceId, title: "Repo", path: "C:/repo" },
		}),
		loadSubagentModels: async () => ({ groups: [] }),
		getSubagentTemplates: () => [],
		close() {},
	};
	return mountComponent(component, { ...base, ...overrides });
}

/**
 * Mount one registered component with the props its slot passes.
 * @param component - the registered render function.
 * @param props - the props the slot hands it.
 * @returns the settled tree pump.
 */
function mountComponent(component, props) {
	const slots = new Map();
	let tree;
	/** Set by any state write, including the ones an awaited request resolves after a pass. */
	let dirty = true;
	/** Let awaited work settle before deciding the tree is stable. */
	const flush = () => new Promise((resolve) => setImmediate(resolve));
	/** Re-render until no state write is left, running effects whose dependencies changed. */
	const settle = async () => {
		for (let pass = 0; pass < 12; pass += 1) {
			let cursor = 0;
			dirty = false;
			activePass = {
				useState(initial) {
					const at = cursor;
					cursor += 1;
					const slot = slots.get(at) ?? { value: initial };
					slots.set(at, slot);
					return [slot.value, (next) => {
						const value = typeof next === "function" ? next(slot.value) : next;
						if (!Object.is(value, slot.value)) {
							slot.value = value;
							dirty = true;
						}
					}];
				},
				useEffect(effect, deps) {
					const at = cursor;
					cursor += 1;
					const slot = slots.get(at);
					if (slot !== undefined && deps !== undefined && slot.deps !== undefined && deps.length === slot.deps.length && deps.every((value, index) => Object.is(value, slot.deps[index]))) return;
					slot?.cleanup?.();
					slots.set(at, { deps, cleanup: effect() });
				},
			};
			try {
				tree = component(props);
			} finally {
				activePass = null;
			}
			await flush();
			if (!dirty) break;
		}
		return tree;
	};
	return { settle };
}

test("the bundle registers a lazy factory under the package id", () => {
	assert.equal(captured.id, PACKAGE_ID);
	assert.equal(typeof captured.factory, "function");
});

test("the bundle exports apply and the client services it uses", () => {
	const exported = loadBundle();
	assert.equal(typeof exported.apply, "function");
	assert.deepEqual(exported.inject, ["slots", "locale", "remote", "remote.pluginManager", "uiConversation", "remote.models"]);
});

test("apply registers the dictionaries, the chat projection, the tab and the settings page", () => {
	const { calls } = applyBundle();
	assert.deepEqual(calls.effects, ["hiss-plugins: dictionaries"]);
	assert.equal(calls.dictionaries.namespace, NS);
	assert.deepEqual(calls.injected, ["conversation.chat.node", "plugins.tab", "settings.section"]);
	assert.deepEqual(calls.optionalInjected, [], "no removed /mcp command surface is injected");
	assert.ok(calls.slotReturns.every((value) => typeof value === "function"), "each slot injection returns the disposer that owns it");
	assert.equal(calls.registered.length, 3);
	assert.equal(calls.registered.some((entry) => entry.registration.name === "shell.overlay"), false);
	assert.equal(calls.definitions.length, 2);
	assert.deepEqual(calls.definitions.map((definition) => definition.kind), ["hiss-command", "hiss-command-prompt"]);
	const { registration, component } = tabOf(calls);
	assert.equal(registration.name, "plugins.tab");
	assert.equal(registration.id, "dsh-hiss-plugins");
	assert.equal(registration.order, 20);
	assert.equal(registration.locale, NS);
	assert.equal(typeof registration.label, "function");
	assert.equal(registration.label(), "dsh-hiss-plugins");
	assert.equal(typeof registration.inject, "function");
	assert.equal(typeof component, "function");
});

test("a plugin command run is echoed as a chat node, so a never-messaged session renders the transcript", () => {
	const { calls } = applyBundle();
	const [definition] = calls.definitions;
	assert.equal(definition.kind, "hiss-command");
	assert.equal(definition.target, "chat");
	for (const name of ["init", "fix", "feat", "review", "openspec", "ponytail", "workflow"]) {
		const run = { type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name, args: name === "review" ? " 整个插件" : "" } };
		assert.deepEqual(definition.match(run), { id: "cmd-1", role: "start" }, `/${name} is echoed`);
	}
	assert.equal(definition.match({ type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name: "mcp", args: "" } }), null, "the removed /mcp command is not echoed");
	const run = { type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name: "review", args: " 整个插件" } };
	assert.equal(definition.match({ type: "command/run", seq: 8, time: 1, data: { commandId: "cmd-3", name: "lan", args: "" } }), null, "the removed /lan command is not echoed");
	assert.equal(definition.match({ type: "command/run", seq: 6, time: 1, data: { commandId: "cmd-2", name: "goal" } }), null, "another plugin's command is not echoed");
	assert.equal(definition.match({ type: "command/run", seq: 9, time: 1, data: { commandId: "cmd-4", name: "simplify", args: " README.md" } }), null, "/simplify is a native skill invocation, not a host command echo");
	assert.equal(definition.match({ type: "command/done", seq: 7, time: 1, data: { commandId: "cmd-1", kind: "success", text: "done" } }), null);
	const match = { ...definition.match(run), event: run };
	const state = definition.start({}, match);
	assert.deepEqual(state, { seq: 5, commandId: "cmd-1", name: "review", text: "/review 整个插件" });
	assert.equal(definition.update({ state }, {}), state, "the contract requires update; a second matching event never changes the state");
	const context = { key: "hiss-command:cmd-1", id: "cmd-1", start: match, matches: [match], state };
	const node = definition.buildViewNode(context);
	assert.equal(node.key, context.key);
	assert.equal(node.kind, "hiss-command");
	assert.notEqual(node.kind, "command", "command nodes alone leave the chat view inactive, which is the bug");
	assert.equal(node.target, "chat");
	assert.equal(node.visibility, "visible");
	assert.ok(node.anchorSeq < run.seq);
	assert.deepEqual(node.data, { name: "review", text: "/review 整个插件" });
	const bare = { type: "command/run", seq: 9, time: 1, data: { commandId: "cmd-9", name: "openspec" } };
	assert.equal(definition.start({}, { ...definition.match(bare), event: bare }).text, "/openspec", "a bare command echoes its name alone");
});

test("a command prompt handed to the model is hidden instead of becoming a turn-trigger row", () => {
	const { calls } = applyBundle();
	const definition = calls.definitions.find((entry) => entry.kind === "hiss-command-prompt");
	assert.ok(definition, "the bundle registers the prompt suppression projection");
	assert.equal(definition.target, "chat");
	for (const kind of ["init", "fix", "feat", "review", "openspec", "workflow-migrate"]) {
		const event = { type: "user/message", seq: 10, time: 1, data: { id: `msg-${kind}`, content: [{ type: "text", text: "instructions" }], source: { kind, form: "notice", summary: "summary" } } };
		assert.deepEqual(definition.match(event), { id: `msg-${kind}`, role: "start", exclusive: true }, `the /${kind} prompt claims chat`);
	}
	const ponytail = { type: "user/message", seq: 11, time: 1, data: { id: "msg-ponytail", content: [{ type: "text", text: "instructions" }], source: { kind: "skill-invocation", name: "ponytail", form: "instructions" } } };
	assert.deepEqual(definition.match(ponytail), { id: "msg-ponytail", role: "start", exclusive: true }, "the /ponytail prompt claims chat");
	const simplifySkill = { type: "user/message", seq: 11, time: 1, data: { id: "msg-simplify", content: [{ type: "text", text: "instructions" }], source: { kind: "skill-invocation", name: "simplify", form: "instructions" } } };
	assert.equal(definition.match(simplifySkill), null, "the native /simplify skill injection stays with the host's skill UI");
	assert.equal(definition.match({ type: "user/message", seq: 12, time: 1, data: { id: "msg-user", content: [], source: { kind: "user" } } }), null, "a human message is never hidden");
	assert.equal(definition.match({ type: "user/message", seq: 13, time: 1, data: { id: "msg-schedule", content: [], source: { kind: "schedule" } } }), null, "another producer's trigger stays visible");
	assert.equal(definition.match({ type: "command/run", seq: 14, time: 1, data: { commandId: "cmd-1", name: "review" } }), null, "only the prompt message is hidden, not the command run");
	const event = { type: "user/message", seq: 10, time: 1, data: { id: "msg-review", content: [], source: { kind: "review", form: "notice" } } };
	const match = { ...definition.match(event), event };
	const state = definition.start({}, match);
	assert.deepEqual(state, { seq: 10 });
	assert.equal(definition.update({ state }, {}), state, "the contract requires update; one prompt is one context");
	assert.equal(definition.buildViewNode({ key: "hiss-command-prompt:msg-review", id: "msg-review", start: match, state }), null, "the prompt leaves no chat node behind");
});

test("the echo view draws the typed line as a user bubble through the user-text slot", () => {
	const { calls } = applyBundle();
	const entry = calls.registered.find((item) => item.registration.name === "conversation.chat.node");
	assert.equal(entry.registration.key, "hiss-command");
	assert.equal(entry.registration.locale, NS);
	const rendered = [];
	const tree = entry.component({
		node: { data: { name: "review", text: "/review 整个插件" } },
		renderFactorySlot(name, props) {
			rendered.push([name, props]);
			return { type: "user-text", props };
		},
	});
	assert.deepEqual(rendered, [["conversation.user.text", {
		text: "/review 整个插件",
		facts: { commands: [{ start: 0, end: 7, name: "review" }] },
		interactive: false,
	}]], "the command token is the confirmed command, the arguments stay plain text");
	const nodes = flatten(tree);
	assert.ok(nodes.some((node) => node.type === "user-text"), "the line is drawn by the shared user-text renderer");
	const row = nodes.find((node) => node.props?.style?.alignItems === "flex-end");
	assert.ok(row, "the bubble is right-aligned like a user message");
	const bubble = nodes.find((node) => node.props?.style?.background === "var(--dsw-specific-bubble)");
	assert.ok(bubble, "the bubble uses the host user-bubble token");
});

test("the inject face exposes the list, the toggle and the bound lookup", () => {
	const { calls } = applyBundle();
	const face = faceOf(calls);
	assert.equal(face.features, undefined, "the face carries no unused feature list");
	assert.equal(typeof face.list, "function");
	assert.equal(typeof face.setEnabled, "function");
	assert.equal(typeof face.t, "function");
});

test("list keeps this package's rows and returns them in the fixed order", async () => {
	const { calls } = applyBundle();
	const rows = await faceOf(calls).list();
	assert.deepEqual(rows, MAPPED);
	assert.deepEqual(rows.map((row) => row.key), FEATURE_KEYS);
});

test("list drops every foreign module name", async () => {
	const { calls } = applyBundle({
		list: () => listOk([
			{ entryId: "core-tools", moduleName: "@deepseek-ai/dsh-tools", enabled: true, fiberPhase: "active", patchId: "core-tools" },
			{ entryId: "hiss-plugins", moduleName: PACKAGE_ID, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins" },
			{ entryId: "other", moduleName: `${PACKAGE_ID}/gitbash-extra`, enabled: true, fiberPhase: "active", patchId: "other" },
			{ entryId: "hiss-project-mcp", moduleName: `${PACKAGE_ID}/project-mcp`, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins-project-mcp" },
		]),
	});
	const rows = await faceOf(calls).list();
	assert.deepEqual(rows.map((row) => row.key), [], "the removed project-mcp row and foreign rows are dropped");
});

test("list throws a readable error when the manager refuses to answer", async () => {
	const { calls } = applyBundle({ list: () => ({ ok: false, error: { code: "gateway/internal", message: "socket closed" } }) });
	await assert.rejects(faceOf(calls).list(), /socket closed/);
});

for (const code of READ_ONLY_CODES) {
	test(`setEnabled explains a ${code} refusal carried by the answer`, async () => {
		const { calls } = applyBundle({ setEnabled: () => ({ ok: false, error: { code, message: code } }) });
		const face = faceOf(calls);
		await assert.rejects(face.setEnabled("hiss-gitbash", false), (error) => {
			assert.equal(error.code, code);
			assert.equal(error.message, face.t(code === "management-required" ? "reasonManagementRequired" : "reasonUnaddressable"));
			assert.ok(!error.message.includes(code), "readable copy must not leak the raw code");
			return true;
		});
	});

	test(`setEnabled explains a ${code} refusal carried by a failed change`, async () => {
		const { calls } = applyBundle({ setEnabled: () => changeOk("failed", { code }) });
		const face = faceOf(calls);
		await assert.rejects(face.setEnabled("hiss-plugins", true), (error) => {
			assert.equal(error.code, code);
			assert.ok(error.message.length > 0);
			assert.ok(!error.message.includes(code), "readable copy must not leak the raw code");
			return true;
		});
	});
}

test("setEnabled forwards both arguments and returns the application", async () => {
	const { calls } = applyBundle({ setEnabled: (entryId, enabled) => changeOk(enabled ? "applied" : "restart-required") });
	const face = faceOf(calls);
	assert.equal(await face.setEnabled("hiss-gitbash", false), "restart-required");
	assert.equal(await face.setEnabled("hiss-extend", true), "applied");
	assert.deepEqual(calls.toggled, [["hiss-gitbash", false], ["hiss-extend", true]]);
});

test("the tab renders one labelled switch per feature once the list arrives", async () => {
	const { calls } = applyBundle();
	const tab = mount(calls);
	const tree = await tab.settle();
	const inputs = flatten(tree).filter((node) => node.type === "input");
	assert.deepEqual(inputs.map((node) => node.props["aria-label"]), FEATURE_KEYS.map((key) => `Toggle ${key}`));
	assert.deepEqual(inputs.map((node) => node.props.type), FEATURE_KEYS.map(() => "checkbox"));
	assert.deepEqual(inputs.map((node) => node.props.checked), MAPPED.map((row) => row.enabled));
	assert.deepEqual(inputs.map((node) => node.props.disabled), MAPPED.map((row) => !row.toggleable));
	const text = textOf(tree);
	for (const copy of ["Git Bash shell on Windows", "Superpowers plus OpenSpec with a bundled pinned CLI; simple tasks skip specs and plans", "ponytail adoption hint and /ponytail level switching", "host extension commands: /init, /fix, /feat, /review and /simplify"]) {
		assert.ok(text.includes(copy), `the card copy ${copy} is missing`);
	}
	assert.ok(text.includes("Enabled"));
	assert.ok(text.includes("Disabled"));
});

test("the Chinese dictionary resolves the tab copy too", async () => {
	const { calls } = applyBundle({ language: "zh" });
	const tab = mount(calls);
	const tree = await tab.settle();
	const text = textOf(tree);
	assert.ok(text.includes("Windows 上的 Git Bash shell"));
	assert.ok(text.includes("整合 Superpowers 与 OpenSpec，随包固定 CLI；简单任务不写规格或计划"));
	assert.ok(text.includes("ponytail 采纳提示与 /ponytail 等级切换"));
	assert.ok(text.includes("宿主扩展命令：/init、/fix、/feat、/review、/simplify"));
});

test("the tab shows the loading line until the manager answers", async () => {
	const { calls } = applyBundle({ list: () => new Promise(() => {}) });
	const tab = mount(calls);
	const tree = await tab.settle();
	assert.ok(textOf(tree).includes("Reading plugins…"));
	assert.equal(flatten(tree).filter((node) => node.type === "input").length, 0);
});

test("a roster without this package's rows renders the empty line and no list", async () => {
	const { calls } = applyBundle({
		list: () => listOk([{ entryId: "core-tools", moduleName: "@deepseek-ai/dsh-tools", enabled: true, fiberPhase: "active", patchId: "core-tools" }]),
	});
	const tab = mount(calls);
	const tree = await tab.settle();
	assert.equal(flatten(tree).filter((node) => node.type === "input").length, 0);
	assert.equal(flatten(tree).filter((node) => node.type === "ul").length, 0);
	assert.ok(textOf(tree).includes("This bundle declares no plugin rows."));
});

test("toggling a switch persists through the manager and re-reads the host", async () => {
	const { calls } = applyBundle();
	const tab = mount(calls);
	const inputs = flatten(await tab.settle()).filter((node) => node.type === "input");
	await inputs[0].props.onChange({ currentTarget: { checked: false } });
	await tab.settle();
	assert.deepEqual(calls.toggled, [["hiss-gitbash", false]]);
	assert.equal(calls.listed, 2, "the page re-reads the host after a toggle");
});

test("a change that waits for a restart is reported to the reader", async () => {
	const { calls } = applyBundle({ setEnabled: () => changeOk("restart-required") });
	const tab = mount(calls);
	const inputs = flatten(await tab.settle()).filter((node) => node.type === "input");
	await inputs[0].props.onChange({ currentTarget: { checked: true } });
	const text = textOf(await tab.settle());
	assert.ok(text.includes("Git Bash"), "the notice uses the localized card title");
	assert.ok(!text.includes("gitbash"), "the internal feature key does not leak into the notice");
	assert.ok(text.includes("after DSH restarts"));
});

test("a refused toggle reports why and still re-reads the host", async () => {
	const { calls } = applyBundle({ setEnabled: () => changeOk("failed", { code: "management-required" }) });
	const tab = mount(calls);
	const inputs = flatten(await tab.settle()).filter((node) => node.type === "input");
	await inputs[0].props.onChange({ currentTarget: { checked: false } });
	const text = textOf(await tab.settle());
	assert.ok(text.includes("DSH manages this plugin itself"));
	assert.ok(!text.includes("management-required"));
	assert.ok(!text.includes("gitbash"), "a failed toggle notice uses the localized title too");
	assert.equal(calls.listed, 2);
});

test("a failed read shows the diagnostic and a retry that re-reads", async () => {
	let answer = { ok: false, error: { code: "gateway/offline", message: "offline" } };
	const { calls } = applyBundle({ list: () => answer });
	const tab = mount(calls);
	const tree = await tab.settle();
	assert.ok(textOf(tree).includes("offline"));
	const retry = flatten(tree).find((node) => node.type === "button");
	assert.equal(retry.props.type, "button");
	answer = listOk();
	await retry.props.onClick();
	const recovered = await tab.settle();
	assert.equal(calls.listed, 2);
	assert.equal(flatten(recovered).filter((node) => node.type === "input").length, 4, "four feature switches render after the retry");
});


test("the settings page registers under the package id in the settings slot", () => {
	const { calls } = applyBundle();
	const { registration, component } = settingsOf(calls);
	assert.equal(registration.id, "dsh-hiss-plugins");
	assert.equal(registration.order, 80);
	assert.equal(registration.locale, NS);
	assert.equal(registration.label(), "dsh-hiss-plugins");
	assert.equal(typeof component, "function");
	const face = registration.inject();
	assert.equal(typeof face.t, "function");
	for (const name of ["load", "save", "loadGlobalRules", "saveGlobalRules", "loadWorkspaces", "loadProjectRules", "saveProjectRules", "loadSubagentModels", "getSubagentTemplates"]) {
		assert.equal(typeof face[name], "function", `the face exposes ${name}`);
	}
});

/** The one initialization selector, distinguished from the workspace picker. */
function initSelectOf(tree, label = "Initialization") {
	return flatten(tree).find((node) => node.type === "select" && node.props["aria-label"] === label);
}

test("the settings page renders one initialization selector, the global editor and the project editor", async () => {
	const { calls } = applyBundle();
	const tree = await mountSettings(calls).settle();
	const text = textOf(tree);
	for (const copy of ["Initialization", "Always", "Smart", "Off", "Global settings", "Global rules", "Project settings", "Project rules", "Repo (C:/repo)"]) {
		assert.ok(text.includes(copy), `the page shows ${copy}`);
	}
	const headings = flatten(tree).filter((node) => node.type === "h2" || node.type === "h3").map((node) => node.props.children);
	assert.deepEqual(headings, ["dsh-hiss-plugins", "Initialization", "Subagents", "Global settings", "Project settings"], "the page uses the native title and group-heading hierarchy");
	assert.equal(flatten(tree).filter((node) => node.type === "button" && node.props.role === "switch").length, 0, "no per-tool initialization switches remain");
	assert.equal(flatten(tree).some((node) => node.props?.["data-setting"] === "initMode"), true);
	const select = initSelectOf(tree);
	assert.ok(select, "one labelled initialization selector renders");
	assert.equal(select.props.value, "smart");
	const options = flatten(select.props.children).filter((node) => node.type === "option");
	assert.deepEqual(options.map((node) => [node.props.value, node.props.children]), [["always", "Always"], ["smart", "Smart"], ["off", "Off"]]);
	const areas = flatten(tree).filter((node) => node.type === "textarea");
	assert.deepEqual(areas.map((node) => node.props.value), ["old global", "old project"]);
	const workspace = flatten(tree).find((node) => node.type === "select" && node.props["aria-label"] === "Workspace");
	assert.ok(workspace, "the workspace picker still renders");
	assert.equal(workspace.props.value, "w1");
	assert.equal(text.includes("Initialize OpenSpec automatically") || text.includes("Initialize CodeGraph automatically"), false);
});

test("the initialization selector uses the paired Chinese labels", async () => {
	const { calls } = applyBundle({ language: "zh" });
	const tree = await mountSettings(calls, { load: async () => ({ initMode: "always" }) }).settle();
	const select = initSelectOf(tree, "初始化");
	assert.ok(select, "the selector is labelled 初始化");
	assert.equal(select.props.value, "always");
	const options = flatten(select.props.children).filter((node) => node.type === "option");
	assert.deepEqual(options.map((node) => node.props.children), ["总是", "智能", "关闭"]);
	const text = textOf(tree);
	assert.ok(text.includes("初始化"));
	assert.equal(text.includes("自动初始化"), false);
	assert.equal(text.includes("不初始化"), false);
});

test("the Subagents section shows the default combined report ratio and saves a valid change", async () => {
	const saved = [];
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [] }),
		save: async (key, value) => {
			saved.push([key, value]);
			return { initMode: "smart", subagents: [], subagentReportRatio: value };
		},
	});
	let tree = await pump.settle();
	assert.equal(profileField(tree, "Combined report ratio").props.value, "80");
	profileField(tree, "Combined report ratio").props.onChange({ currentTarget: { value: "65" } });
	tree = await pump.settle();
	profileField(tree, "Combined report ratio").props.onBlur();
	tree = await pump.settle();
	assert.deepEqual(saved, [["subagentReportRatio", 65]]);
	assert.equal(profileField(tree, "Combined report ratio").props.value, "65");
	assert.equal(profileField(tree, "Combined report ratio").props.disabled, false);
});

test("the combined report ratio loads its saved value and rejects invalid drafts", async () => {
	const saved = [];
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [], subagentReportRatio: 72 }),
		save: async (key, value) => {
			saved.push([key, value]);
			return { initMode: "smart", subagents: [], subagentReportRatio: value };
		},
	});
	let tree = await pump.settle();
	assert.equal(profileField(tree, "Combined report ratio").props.value, "72");
	for (const invalid of ["0", "101", "80.5"]) {
		profileField(tree, "Combined report ratio").props.onChange({ currentTarget: { value: invalid } });
		tree = await pump.settle();
		profileField(tree, "Combined report ratio").props.onBlur();
		tree = await pump.settle();
		assert.equal(saved.length, 0, `${invalid} is not written`);
		assert.ok(textOf(tree).includes("Enter a whole number from 1 to 100."));
		assert.equal(profileField(tree, "Combined report ratio").props.value, invalid, "the invalid draft stays for correction");
	}
});

test("the combined report ratio disables while saving and reports a failed save", async () => {
	const gate = deferred();
	const { calls } = applyBundle();
	let submitted;
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [] }),
		save: (key, value) => {
			submitted = [key, value];
			return gate.promise;
		},
	});
	let tree = await pump.settle();
	profileField(tree, "Combined report ratio").props.onChange({ currentTarget: { value: "65" } });
	tree = await pump.settle();
	profileField(tree, "Combined report ratio").props.onBlur();
	tree = await pump.settle();
	assert.deepEqual(submitted, ["subagentReportRatio", 65]);
	assert.equal(profileField(tree, "Combined report ratio").props.disabled, true);
	gate.resolve({ initMode: "smart", subagents: [], subagentReportRatio: 65 });
	tree = await pump.settle();
	assert.equal(profileField(tree, "Combined report ratio").props.disabled, false);
	assert.equal(profileField(tree, "Combined report ratio").props.value, "65");
	{
		const failed = mountSettings(calls, {
			load: async () => ({ initMode: "smart", subagents: [] }),
			save: async () => { throw new Error("disk full"); },
		});
		tree = await failed.settle();
		profileField(tree, "Combined report ratio").props.onChange({ currentTarget: { value: "65" } });
		tree = await failed.settle();
		profileField(tree, "Combined report ratio").props.onBlur();
		tree = await failed.settle();
		assert.ok(textOf(tree).includes("Saving the combined report ratio failed: disk full"));
		assert.equal(profileField(tree, "Combined report ratio").props.value, "65", "the failed draft stays for correction");
	}
});

test("the settings page persists the mode and both rules", async () => {
	const { calls } = applyBundle();
	const savedSettings = [];
	const savedGlobal = [];
	const savedProject = [];
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "off" }),
		save: async (key, value) => {
			savedSettings.push([key, value]);
			return { initMode: value };
		},
		saveGlobalRules: async (content) => {
			savedGlobal.push(content);
			return { content, storePath: "C:/home/.dsh/hiss-rules.json" };
		},
		saveProjectRules: async (workspaceId, content) => {
			savedProject.push([workspaceId, content]);
			return { content, storePath: "C:/home/.dsh/hiss-rules.json", workspace: { id: workspaceId, title: "Other", path: "C:/other" } };
		},
	});
	let tree = await pump.settle();
	initSelectOf(tree).props.onChange({ currentTarget: { value: "always" } });
	tree = await pump.settle();
	assert.deepEqual(savedSettings, [["initMode", "always"]]);
	assert.equal(initSelectOf(tree).props.value, "always", "the displayed mode becomes the saved result");

	const globalArea = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Global rules");
	globalArea.props.onChange({ currentTarget: { value: "new global" } });
	tree = await pump.settle();
	flatten(tree).find((node) => node.type === "button" && node.props["aria-label"] === "Save global rules").props.onClick();
	tree = await pump.settle();
	assert.deepEqual(savedGlobal, ["new global"]);
	assert.ok(textOf(tree).includes("Saved."));

	const select = flatten(tree).find((node) => node.type === "select" && node.props["aria-label"] === "Workspace");
	select.props.onChange({ currentTarget: { value: "w2" } });
	tree = await pump.settle();
	const projectArea = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Project rules");
	assert.equal(projectArea.props.value, "other project");
	projectArea.props.onChange({ currentTarget: { value: "new project" } });
	tree = await pump.settle();
	flatten(tree).find((node) => node.type === "button" && node.props["aria-label"] === "Save project rules").props.onClick();
	tree = await pump.settle();
	assert.deepEqual(savedProject, [["w2", "new project"]]);
});

test("a refused initialization save is reported and keeps the previous mode", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "off" }),
		save: async () => {
			throw new Error("the host refused the request");
		},
	});
	const select = initSelectOf(await pump.settle());
	select.props.onChange({ currentTarget: { value: "smart" } });
	const tree = await pump.settle();
	const text = textOf(tree);
	assert.match(text, /the host refused the request/u);
	assert.match(text, /Saving Initialization failed/u, "the error names the setting, not its config key");
	assert.equal(text.includes("initMode"), false, "the internal key stays out of the copy");
	assert.equal(initSelectOf(tree).props.value, "off", "the control returns to the previously saved mode");
});

test("the initialization selector disables while its save is in flight", async () => {
	let release;
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "off" }),
		save: () => new Promise((resolve) => { release = resolve; }),
	});
	initSelectOf(await pump.settle()).props.onChange({ currentTarget: { value: "smart" } });
	let tree = await pump.settle();
	assert.equal(initSelectOf(tree).props.disabled, true, "the selector is disabled while saving");
	release({ initMode: "smart" });
	tree = await pump.settle();
	assert.equal(initSelectOf(tree).props.disabled, false);
	assert.equal(initSelectOf(tree).props.value, "smart");
});

test("a failed page load shows the diagnostic instead of the editors", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => {
			throw new Error("settings.json is unreadable");
		},
	});
	const tree = await pump.settle();
	assert.match(textOf(tree), /settings\.json is unreadable/u);
	assert.equal(flatten(tree).filter((node) => node.type === "input").length, 0);
	assert.equal(flatten(tree).filter((node) => node.type === "button" && node.props.role === "switch").length, 0);
	assert.equal(initSelectOf(tree), undefined);
	assert.equal(flatten(tree).filter((node) => node.type === "textarea").length, 0);
});

test("a failed project load is reported without hiding the global editor", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		loadProjectRules: async () => {
			throw new Error("project store is unreadable");
		},
	});
	const tree = await pump.settle();
	assert.match(textOf(tree), /project store is unreadable/u);
	const areas = flatten(tree).filter((node) => node.type === "textarea");
	assert.equal(areas.length, 1);
	assert.equal(areas[0].props.value, "old global");
});

test("the settings page shows its loading line until the host answers", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, { load: () => new Promise(() => {}) });
	const tree = await pump.settle();
	assert.ok(textOf(tree).includes("Reading settings…"));
	assert.equal(flatten(tree).filter((node) => node.type === "input").length, 0);
	assert.equal(flatten(tree).filter((node) => node.type === "button" && node.props.role === "switch").length, 0);
	assert.equal(initSelectOf(tree), undefined);
	assert.equal(flatten(tree).filter((node) => node.type === "textarea").length, 0);
});

test("a page without workspaces keeps the global editor and hides the project editor", async () => {
	const { calls } = applyBundle();
	let projectLoads = 0;
	const pump = mountSettings(calls, {
		loadWorkspaces: async () => ({ workspaces: [] }),
		loadProjectRules: async () => {
			projectLoads += 1;
			return { content: "", storePath: "p", workspace: { id: "w", title: "", path: "p" } };
		},
	});
	const tree = await pump.settle();
	assert.ok(textOf(tree).includes("No registered workspaces"));
	assert.equal(flatten(tree).find((node) => node.type === "select" && node.props["aria-label"] === "Workspace"), undefined);
	assert.ok(initSelectOf(tree), "the initialization selector remains when no workspace is registered");
	assert.equal(flatten(tree).filter((node) => node.type === "textarea").length, 1);
	assert.equal(projectLoads, 0);
});

test("both inlined dictionaries carry the same keys and every value", () => {
	const { calls } = applyBundle();
	const { namespace, dictionaries } = calls.dictionaries;
	assert.equal(namespace, NS);
	assert.deepEqual(Object.keys(dictionaries.en).sort(), Object.keys(dictionaries.zh).sort());
	for (const language of ["en", "zh"]) {
		for (const [key, value] of Object.entries(dictionaries[language])) {
			assert.equal(typeof value, "string", `dictionary entry ${key} is a string`);
			assert.notEqual(value, "", `dictionary entry ${key} is not empty`);
		}
	}
});

test("the locale JSON files carry only the host-read display metadata", () => {
	for (const language of ["en", "zh"]) {
		const parsed = JSON.parse(readFileSync(join(HERE, "..", "locale", `${language}.json`), "utf8"));
		assert.deepEqual(Object.keys(parsed), ["meta"], "the browser half owns the UI copy; the JSON file only feeds the Plugins page");
		assert.equal(typeof parsed.meta.title, "string");
		assert.equal(typeof parsed.meta.description, "string");
	}
});
test("the settings face sends the host settings and rule actions", async () => {
	const realFetch = globalThis.fetch;
	const bodies = [];
	globalThis.fetch = async (url, init) => {
		bodies.push({ url, body: JSON.parse(init.body) });
		return { ok: true, async json() { return { ok: true, value: { content: "", storePath: "p", workspaces: [] } }; } };
	};
	try {
		const { calls } = applyBundle();
		const face = settingsOf(calls).registration.inject();
		await face.load();
		await face.save("initMode", "smart");
		await face.loadGlobalRules();
		await face.saveGlobalRules("g");
		await face.loadWorkspaces();
		await face.loadProjectRules("w1");
		await face.saveProjectRules("w1", "p");
		assert.deepEqual(bodies.map((entry) => entry.body), [
			{ action: "read" },
			{ action: "set", key: "initMode", value: "smart" },
			{ action: "read-rules", scope: "global" },
			{ action: "write-rules", scope: "global", content: "g" },
			{ action: "list-workspaces" },
			{ action: "read-rules", scope: "project", workspaceId: "w1" },
			{ action: "write-rules", scope: "project", workspaceId: "w1", content: "p" },
		]);
		assert.ok(bodies.every((entry) => entry.url === "/hiss-plugins/settings"));
	} finally {
		globalThis.fetch = realFetch;
	}
});

test("a switch disables while its write is in flight", async () => {
	let release;
	const { calls } = applyBundle({ setEnabled: () => new Promise((resolve) => { release = resolve; }) });
	const tab = mount(calls);
	const inputs = flatten(await tab.settle()).filter((node) => node.type === "input");
	inputs[1].props.onChange({ currentTarget: { checked: true } });
	const pending = await tab.settle();
	assert.equal(flatten(pending).filter((node) => node.type === "input")[1].props.disabled, true, "the switch is disabled while its write runs");
	release(changeOk());
	await tab.settle();
	assert.equal(calls.toggled.length, 1);
});

test("a later successful switch clears the previous failure", async () => {
	let behavior = () => changeOk("failed", { code: "management-required" });
	const { calls } = applyBundle({ setEnabled: () => behavior() });
	const tab = mount(calls);
	let inputs = flatten(await tab.settle()).filter((node) => node.type === "input");
	await inputs[1].props.onChange({ currentTarget: { checked: true } });
	assert.ok(textOf(await tab.settle()).includes("DSH manages this plugin itself"));
	behavior = () => changeOk();
	inputs = flatten(await tab.settle()).filter((node) => node.type === "input");
	await inputs[1].props.onChange({ currentTarget: { checked: true } });
	assert.ok(!textOf(await tab.settle()).includes("DSH manages this plugin itself"), "the old failure is gone");
});

test("the workspace picker is locked while its rule saves", async () => {
	let release;
	const { calls } = applyBundle();
	const pump = mountSettings(calls, { saveProjectRules: () => new Promise((resolve) => { release = resolve; }) });
	const saveButton = flatten(await pump.settle()).find((node) => node.type === "button" && node.props["aria-label"] === "Save project rules");
	saveButton.props.onClick();
	const select = flatten(await pump.settle()).find((node) => node.type === "select" && node.props["aria-label"] === "Workspace");
	assert.equal(select.props.disabled, true, "the picker cannot switch workspaces mid-save");
	release({ content: "old project", storePath: "p", workspace: { id: "w1", title: "Repo", path: "C:/repo" } });
	await pump.settle();
});

test("a 200 answer that is not JSON is an error, not empty data", async () => {
	const realFetch = globalThis.fetch;
	globalThis.fetch = async () => ({ ok: true, async json() { throw new Error("not json"); } });
	try {
		const { calls } = applyBundle();
		await assert.rejects(() => settingsOf(calls).registration.inject().load(), /unreadable answer/u);
	} finally {
		globalThis.fetch = realFetch;
	}
});

test("feature cards show a localized title instead of the raw key", async () => {
	const { calls } = applyBundle({ language: "zh" });
	const text = textOf(await mount(calls).settle());
	assert.ok(text.includes("Git Bash"), text);
	assert.ok(text.includes("扩展命令"), text);
});

/** One manually settled promise. */
function deferred() {
	let resolve;
	let reject;
	const promise = new Promise((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

test("typing during a slow global rule save is not overwritten by the saved text", async () => {
	const { calls } = applyBundle();
	const gate = deferred();
	let submitted;
	const pump = mountSettings(calls, {
		saveGlobalRules: (content) => {
			submitted = content;
			return gate.promise;
		},
	});
	let tree = await pump.settle();
	let area = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Global rules");
	area.props.onChange({ currentTarget: { value: "first" } });
	tree = await pump.settle();
	flatten(tree).find((node) => node.type === "button" && node.props["aria-label"] === "Save global rules").props.onClick();
	tree = await pump.settle();
	area = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Global rules");
	area.props.onChange({ currentTarget: { value: "second" } });
	tree = await pump.settle();
	assert.equal(submitted, "first");
	gate.resolve({ content: "first", storePath: "C:/home/.dsh/hiss-rules.json" });
	tree = await pump.settle();
	area = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Global rules");
	assert.equal(area.props.value, "second");
});

test("typing during a slow project rule save is not overwritten by the saved text", async () => {
	const { calls } = applyBundle();
	const gate = deferred();
	let submitted;
	const pump = mountSettings(calls, {
		saveProjectRules: (workspaceId, content) => {
			submitted = content;
			return gate.promise;
		},
	});
	let tree = await pump.settle();
	let area = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Project rules");
	area.props.onChange({ currentTarget: { value: "project one" } });
	tree = await pump.settle();
	flatten(tree).find((node) => node.type === "button" && node.props["aria-label"] === "Save project rules").props.onClick();
	tree = await pump.settle();
	area = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Project rules");
	area.props.onChange({ currentTarget: { value: "project two" } });
	tree = await pump.settle();
	assert.equal(submitted, "project one");
	gate.resolve({ content: "project one", storePath: "C:/home/.dsh/hiss-rules.json", workspace: { id: "w1", title: "Repo", path: "C:/repo" } });
	tree = await pump.settle();
	area = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Project rules");
	assert.equal(area.props.value, "project two");
});

test("finishing one feature toggle does not re-enable another row's in-flight toggle", async () => {
	const requests = [];
	const { calls } = applyBundle({
		setEnabled: (entryId, enabled) => {
			const gate = deferred();
			requests.push({ entryId, enabled, gate });
			return gate.promise;
		},
	});
	const tab = mount(calls);
	let tree = await tab.settle();
	let inputs = flatten(tree).filter((node) => node.type === "input");
	inputs[1].props.onChange({ currentTarget: { checked: true } });
	tree = await tab.settle();
	inputs = flatten(tree).filter((node) => node.type === "input");
	inputs[2].props.onChange({ currentTarget: { checked: true } });
	tree = await tab.settle();
	assert.equal(requests.length, 2);
	inputs = flatten(tree).filter((node) => node.type === "input");
	assert.equal(inputs[1].props.disabled, true);
	assert.equal(inputs[2].props.disabled, true);
	requests[0].gate.resolve(changeOk());
	tree = await tab.settle();
	inputs = flatten(tree).filter((node) => node.type === "input");
	assert.equal(inputs[1].props.disabled, false);
	assert.equal(inputs[2].props.disabled, true, "the second row stays disabled while its write is still running");
	requests[1].gate.resolve(changeOk());
	tree = await tab.settle();
	inputs = flatten(tree).filter((node) => node.type === "input");
	assert.equal(inputs[2].props.disabled, false);
});

test("the settings face reads the model catalog and reports catalog failures", async () => {
	const { calls } = applyBundle({
		catalog: { ok: true, value: { groups: [{ id: "p", name: "Provider", models: [{ id: "m", name: "Model M" }] }], failures: [] } },
	});
	const face = settingsOf(calls).registration.inject();
	assert.deepEqual(await face.loadSubagentModels(), {
		groups: [{ id: "p", name: "Provider", models: [{ id: "m", name: "Model M" }] }],
	});
	assert.equal(calls.catalogCalls, 1);
	assert.equal(face.saveSubagentModel, undefined, "profile models save through the plugin settings document");
	const offline = applyBundle({ catalog: { ok: false, error: { code: "models/unavailable", message: "offline" } } });
	const failed = await settingsOf(offline.calls).registration.inject().loadSubagentModels();
	assert.deepEqual(failed.groups, []);
	assert.match(failed.catalogError, /offline/u);
});

/** One labelled profile control. */
function profileField(tree, label) {
	return flatten(tree).find((node) => (node.type === "input" || node.type === "select" || node.type === "textarea") && node.props["aria-label"] === label);
}

/** One button by its aria-label. */
function buttonOf(tree, label) {
	return flatten(tree).find((node) => node.type === "button" && node.props["aria-label"] === label);
}

/** The disclosure button for one numbered Subagent row. */
function profileToggle(tree, index) {
	return flatten(tree).filter((node) => node.type === "button" && typeof node.props["aria-expanded"] === "boolean")[index];
}

test("the settings page starts Subagent profiles collapsed and expands them with their fields", async () => {
	const profiles = [
		{ name: "reviewer", model: { provider: "p", model: "m" }, tools: "read-only", description: "Review code.", prompt: "Be rigorous." },
		{ name: "tester", model: { provider: "old", model: "gone" }, tools: "read-write-web", description: "Run tests.", prompt: "" },
	];
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: profiles }),
		loadSubagentModels: async () => ({
			groups: [{ id: "p", name: "Provider", models: [{ id: "m", name: "Model M" }, { id: "n", name: "Model N" }] }],
			catalogError: "partial",
		}),
	});
	let tree = await pump.settle();
	for (const copy of ["Subagents", "reviewer", "tester", "Models are unavailable: partial"]) {
		assert.ok(textOf(tree).includes(copy), `the collapsed page shows ${copy}`);
	}
	assert.equal(profileField(tree, "Name 1"), undefined, "the first editor starts collapsed");
	assert.equal(profileField(tree, "Name 2"), undefined, "the second editor starts collapsed");
	assert.equal(profileToggle(tree, 0).props["aria-expanded"], false);
	profileToggle(tree, 0).props.onClick();
	tree = await pump.settle();
	profileToggle(tree, 1).props.onClick();
	tree = await pump.settle();
	assert.equal(profileToggle(tree, 0).props["aria-expanded"], true);
	assert.equal(profileToggle(tree, 1).props["aria-expanded"], true);
	const text = textOf(tree);
	for (const copy of ["Subagent 1", "Subagent 2", "Tell the model what this Subagent is for.", "Prepended to the task sent to this Subagent; optional."]) {
		assert.ok(text.includes(copy), `the expanded page shows ${copy}`);
	}
	assert.equal(profileField(tree, "Name 1").props.value, "reviewer");
	assert.equal(profileField(tree, "Model 1").props.value, "p\u0000m");
	assert.equal(profileField(tree, "Tool access 1").props.value, "read-only");
	const toolOptions = flatten(profileField(tree, "Tool access 1").props.children).filter((node) => node.type === "option");
	assert.deepEqual(toolOptions.map((node) => node.props.value), ["read-only", "read-only-web", "read-write", "read-write-web", "all"]);
	assert.equal(toolOptions[4].props.children, "All tools (unrestricted)");
	assert.equal(profileField(tree, "Description 1").props.value, "Review code.");
	assert.equal(profileField(tree, "Prompt 1").props.value, "Be rigorous.");
	assert.equal(profileField(tree, "Name 2").props.value, "tester");
	assert.equal(profileField(tree, "Model 2").props.value, "old\u0000gone");
	const modelOptions = flatten(profileField(tree, "Model 1").props.children).filter((node) => node.type === "option");
	assert.ok(modelOptions.some((node) => node.props.value === "" && node.props.children === "Host default (no override)"));
	assert.ok(modelOptions.some((node) => node.props.value === "p\u0000n" && node.props.children === "Model N · Provider"));
	const savedUnavailable = flatten(profileField(tree, "Model 2").props.children).filter((node) => node.type === "option");
	assert.ok(savedUnavailable.some((node) => node.props.children === "Saved but currently unavailable: old/gone"));
	assert.ok(buttonOf(tree, "Remove Subagent reviewer"));
	assert.ok(buttonOf(tree, "Remove Subagent tester"));
	assert.ok(buttonOf(tree, "Add Subagent"));
	assert.ok(buttonOf(tree, "Save Subagents"));
});

test("collapsing a Subagent keeps its unsaved draft in the summary", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [
			{ name: "reviewer", model: null, description: "Review code.", prompt: "" },
			{ name: "tester", model: null, description: "Run tests.", prompt: "" },
		] }),
	});
	let tree = await pump.settle();
	profileToggle(tree, 0).props.onClick();
	tree = await pump.settle();
	profileField(tree, "Name 1").props.onChange({ currentTarget: { value: "helper" } });
	tree = await pump.settle();
	profileToggle(tree, 0).props.onClick();
	tree = await pump.settle();
	assert.equal(profileField(tree, "Name 1"), undefined, "the collapsed editor leaves the tree");
	assert.ok(textOf(tree).includes("helper"), "the summary reflects the unsaved name");
	assert.ok(textOf(tree).includes("tester"), "the other summary remains visible");
	profileToggle(tree, 0).props.onClick();
	tree = await pump.settle();
	assert.equal(profileField(tree, "Name 1").props.value, "helper", "reopening keeps the draft");
});

test("removing an expanded Subagent keeps the remaining editor aligned", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [
			{ name: "reviewer", model: null, description: "Review code.", prompt: "" },
			{ name: "tester", model: null, description: "Run tests.", prompt: "" },
		] }),
	});
	let tree = await pump.settle();
	profileToggle(tree, 0).props.onClick();
	tree = await pump.settle();
	profileToggle(tree, 1).props.onClick();
	tree = await pump.settle();
	profileField(tree, "Name 2").props.onChange({ currentTarget: { value: "runner" } });
	tree = await pump.settle();
	buttonOf(tree, "Remove Subagent reviewer").props.onClick();
	tree = await pump.settle();
	assert.equal(profileToggle(tree, 0).props["aria-expanded"], true, "the remaining entry stays open");
	assert.equal(profileField(tree, "Name 1").props.value, "runner", "its draft moves with the row");
	assert.equal(profileToggle(tree, 1), undefined);
});

test("the settings page adds, edits, removes and saves multiple Subagent profiles", async () => {
	const saved = [];
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [] }),
		save: async (key, value) => {
			saved.push([key, value]);
			return key === "subagents" ? { initMode: "smart", subagents: value } : { initMode: "smart", subagents: [] };
		},
		loadSubagentModels: async () => ({
			groups: [{ id: "p", name: "Provider", models: [{ id: "m", name: "Model M" }, { id: "n", name: "Model N" }] }],
		}),
	});
	let tree = await pump.settle();
	assert.ok(textOf(tree).includes("No Subagents configured; the model can still use generic Subagents."));
	assert.equal(profileField(tree, "Name 1"), undefined);
	buttonOf(tree, "Add Subagent").props.onClick();
	tree = await pump.settle();
	assert.equal(profileToggle(tree, 0).props["aria-expanded"], true, "a new entry opens for editing");
	profileField(tree, "Name 1").props.onChange({ currentTarget: { value: " reviewer " } });
	profileField(tree, "Model 1").props.onChange({ currentTarget: { value: "p\u0000n" } });
	profileField(tree, "Tool access 1").props.onChange({ currentTarget: { value: "read-only" } });
	profileField(tree, "Description 1").props.onChange({ currentTarget: { value: " Review code. " } });
	profileField(tree, "Prompt 1").props.onChange({ currentTarget: { value: " Be rigorous. " } });
	tree = await pump.settle();
	buttonOf(tree, "Add Subagent").props.onClick();
	tree = await pump.settle();
	assert.equal(profileToggle(tree, 1).props["aria-expanded"], true, "the next new entry also opens");
	profileField(tree, "Name 2").props.onChange({ currentTarget: { value: "tester" } });
	profileField(tree, "Description 2").props.onChange({ currentTarget: { value: "Run tests." } });
	tree = await pump.settle();
	buttonOf(tree, "Save Subagents").props.onClick();
	tree = await pump.settle();
	assert.deepEqual(saved, [["subagents", [
		{ name: "reviewer", model: { provider: "p", model: "n" }, tools: "read-only", description: "Review code.", prompt: "Be rigorous." },
		{ name: "tester", model: null, tools: "all", description: "Run tests.", prompt: "" },
	]]]);
	assert.ok(textOf(tree).includes("Saved."));
	assert.equal(profileField(tree, "Name 1").props.value, "reviewer");
	assert.equal(profileField(tree, "Name 2").props.value, "tester");
	buttonOf(tree, "Remove Subagent tester").props.onClick();
	tree = await pump.settle();
	assert.equal(profileField(tree, "Name 1").props.value, "reviewer");
	assert.equal(profileField(tree, "Name 2"), undefined);
	buttonOf(tree, "Save Subagents").props.onClick();
	tree = await pump.settle();
	assert.deepEqual(saved[1], ["subagents", [
		{ name: "reviewer", model: { provider: "p", model: "n" }, tools: "read-only", description: "Review code.", prompt: "Be rigorous." },
	]]);
});

test("invalid, duplicate, and descriptionless Subagent profiles are blocked before saving", async () => {
	const saved = [];
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [] }),
		save: async (key, value) => {
			saved.push([key, value]);
			return { initMode: "smart", subagents: value };
		},
	});
	let tree = await pump.settle();
	buttonOf(tree, "Add Subagent").props.onClick();
	tree = await pump.settle();
	profileField(tree, "Name 1").props.onChange({ currentTarget: { value: "Bad Name" } });
	profileField(tree, "Description 1").props.onChange({ currentTarget: { value: "x" } });
	tree = await pump.settle();
	buttonOf(tree, "Save Subagents").props.onClick();
	tree = await pump.settle();
	assert.equal(saved.length, 0);
	assert.ok(textOf(tree).includes("Invalid Subagent name"));

	profileField(tree, "Name 1").props.onChange({ currentTarget: { value: "reviewer" } });
	profileField(tree, "Description 1").props.onChange({ currentTarget: { value: "   " } });
	tree = await pump.settle();
	buttonOf(tree, "Save Subagents").props.onClick();
	tree = await pump.settle();
	assert.equal(saved.length, 0);
	assert.ok(textOf(tree).includes("Give Subagent reviewer a one-sentence description for the model."));

	profileField(tree, "Description 1").props.onChange({ currentTarget: { value: "Review code." } });
	tree = await pump.settle();
	buttonOf(tree, "Add Subagent").props.onClick();
	tree = await pump.settle();
	profileField(tree, "Name 2").props.onChange({ currentTarget: { value: "reviewer" } });
	profileField(tree, "Description 2").props.onChange({ currentTarget: { value: "Also review." } });
	tree = await pump.settle();
	buttonOf(tree, "Save Subagents").props.onClick();
	tree = await pump.settle();
	assert.equal(saved.length, 0);
	assert.ok(textOf(tree).includes("Subagent names must be unique: reviewer"));
});

test("saving invalid collapsed Subagents opens the first offending editor", async () => {
	const saved = [];
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [
			{ name: "reviewer", model: null, description: "Review code.", prompt: "" },
			{ name: "Bad Name", model: null, description: "Broken.", prompt: "" },
			{ name: "tester", model: null, description: "Run tests.", prompt: "" },
		] }),
		save: async (key, value) => {
			saved.push([key, value]);
			return { initMode: "smart", subagents: value };
		},
	});
	let tree = await pump.settle();
	assert.equal(profileField(tree, "Name 2"), undefined);
	buttonOf(tree, "Save Subagents").props.onClick();
	tree = await pump.settle();
	assert.equal(saved.length, 0);
	assert.ok(textOf(tree).includes("Invalid Subagent name"));
	assert.equal(profileToggle(tree, 0).props["aria-expanded"], false);
	assert.equal(profileToggle(tree, 1).props["aria-expanded"], true, "the invalid entry opens");
	assert.equal(profileToggle(tree, 2).props["aria-expanded"], false);
	assert.equal(profileField(tree, "Name 2").props.value, "Bad Name");
	profileField(tree, "Name 2").props.onChange({ currentTarget: { value: "reviewer" } });
	tree = await pump.settle();
	profileToggle(tree, 1).props.onClick();
	tree = await pump.settle();
	assert.equal(profileField(tree, "Name 2"), undefined);
	buttonOf(tree, "Save Subagents").props.onClick();
	tree = await pump.settle();
	assert.ok(textOf(tree).includes("Subagent names must be unique: reviewer"));
	assert.equal(profileToggle(tree, 1).props["aria-expanded"], true, "the duplicate reopens");
	assert.equal(profileField(tree, "Name 2").props.value, "reviewer");
});

test("a failed Subagent save keeps the drafts and reports the failure", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [{ name: "reviewer", model: null, description: "Review code.", prompt: "" }] }),
		save: async () => { throw new Error("disk full"); },
	});
	let tree = await pump.settle();
	assert.equal(profileField(tree, "Name 1"), undefined);
	profileToggle(tree, 0).props.onClick();
	tree = await pump.settle();
	profileField(tree, "Name 1").props.onChange({ currentTarget: { value: "helper" } });
	tree = await pump.settle();
	buttonOf(tree, "Save Subagents").props.onClick();
	tree = await pump.settle();
	assert.ok(textOf(tree).includes("Saving Subagents failed: disk full"));
	assert.equal(profileField(tree, "Name 1").props.value, "helper");
	assert.equal(profileToggle(tree, 0).props["aria-expanded"], true, "the editor stays open for correction");
});

test("the Subagent profile controls start collapsed and show Chinese labels when expanded", async () => {
	const { calls } = applyBundle({ language: "zh" });
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [{ name: "reviewer", model: null, description: "审查代码。", prompt: "严谨。" }] }),
	});
	let tree = await pump.settle();
	for (const copy of ["子智能体", "合并汇报比例", "reviewer", "添加子智能体", "保存子智能体"]) {
		assert.ok(textOf(tree).includes(copy), `the collapsed page shows ${copy}`);
	}
	assert.equal(profileField(tree, "合并汇报比例").props.value, "80");
	assert.equal(profileField(tree, "名称 1"), undefined);
	assert.equal(profileToggle(tree, 0).props["aria-expanded"], false);
	profileToggle(tree, 0).props.onClick();
	tree = await pump.settle();
	const text = textOf(tree);
	for (const copy of ["子智能体", "子智能体 1", "名称", "模型", "工具可用性", "调用描述", "提示词", "添加子智能体", "保存子智能体", "删除", "告诉模型这个子智能体适合处理什么。"]) {
		assert.ok(text.includes(copy), `the page shows ${copy}`);
	}
	assert.equal(profileField(tree, "名称 1").props.value, "reviewer");
	assert.equal(profileField(tree, "模型 1").props.value, "");
	assert.equal(profileField(tree, "工具可用性 1").props.value, "all");
	assert.equal(profileField(tree, "调用描述 1").props.value, "审查代码。");
	assert.equal(profileField(tree, "提示词 1").props.value, "严谨。");
	assert.ok(buttonOf(tree, "删除子智能体 reviewer"));
});

test("built-in common Subagent templates are distinct, localized, and valid", () => {
	const zhFace = settingsOf(applyBundle({ language: "zh" }).calls).registration.inject();
	const enFace = settingsOf(applyBundle({ language: "en" }).calls).registration.inject();
	const zh = zhFace.getSubagentTemplates();
	const en = enFace.getSubagentTemplates();
	assert.deepEqual(zh.map((item) => item.name), ["code-reviewer", "explorer", "debugger", "test-engineer", "doc-writer"]);
	assert.deepEqual(en.map((item) => item.name), zh.map((item) => item.name));
	for (const [index, item] of zh.entries()) {
		assert.match(item.name, /^[a-z][a-z0-9-]{0,31}$/u);
		assert.notEqual(item.name, "lead");
		assert.equal(item.model, null, "templates inherit the Host default model until the user picks one");
		assert.ok(item.description.length > 0 && item.prompt.length > 0);
		assert.ok(en[index].description.length > 0 && en[index].prompt.length > 0);
		assert.notEqual(en[index].description, item.description, "the English and Chinese templates differ");
		assert.ok(!item.description.includes("\n"), "routing descriptions stay one line");
	}
	assert.match(zh[0].description, /审查代码/u);
	assert.match(en[0].description, /Reviews code/u);
	assert.deepEqual(zh.map((item) => item.tools), ["read-only", "read-only", "read-write", "read-write", "read-write"]);
	assert.deepEqual(en.map((item) => item.tools), zh.map((item) => item.tools));
});

test("Add common Subagents appends only missing templates and keeps custom profiles", async () => {
	const templates = [
		{ name: "code-reviewer", model: null, tools: "read-only", description: "Review.", prompt: "Be rigorous." },
		{ name: "explorer", model: null, tools: "read-only", description: "Explore.", prompt: "Map the code." },
		{ name: "doc-writer", model: null, tools: "read-write", description: "Write docs.", prompt: "Document the change." },
	];
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", subagents: [{ name: "code-reviewer", model: null, description: "Custom.", prompt: "Mine." }] }),
		getSubagentTemplates: () => templates,
	});
	let tree = await pump.settle();
	assert.equal(profileField(tree, "Name 1"), undefined, "the existing profile starts collapsed");
	buttonOf(tree, "Add common Subagents").props.onClick();
	tree = await pump.settle();
	assert.equal(profileField(tree, "Name 1"), undefined, "the existing profile stays collapsed");
	assert.equal(profileToggle(tree, 1).props["aria-expanded"], true);
	assert.equal(profileToggle(tree, 2).props["aria-expanded"], true);
	assert.equal(profileField(tree, "Name 2").props.value, "explorer");
	assert.equal(profileField(tree, "Description 2").props.value, "Explore.");
	assert.equal(profileField(tree, "Prompt 2").props.value, "Map the code.");
	assert.equal(profileField(tree, "Model 2").props.value, "");
	assert.equal(profileField(tree, "Tool access 2").props.value, "read-only");
	assert.equal(profileField(tree, "Name 3").props.value, "doc-writer");
	assert.equal(profileField(tree, "Description 3").props.value, "Write docs.");
	assert.equal(profileField(tree, "Tool access 3").props.value, "read-write");
	assert.ok(textOf(tree).includes("Common Subagents added."));
	profileToggle(tree, 0).props.onClick();
	tree = await pump.settle();
	assert.equal(profileField(tree, "Name 1").props.value, "code-reviewer");
	assert.equal(profileField(tree, "Description 1").props.value, "Custom.", "the existing profile is not overwritten");
	assert.equal(profileField(tree, "Prompt 1").props.value, "Mine.");
	buttonOf(tree, "Add common Subagents").props.onClick();
	tree = await pump.settle();
	assert.equal(profileField(tree, "Name 4"), undefined, "a second click does not duplicate templates");
});
