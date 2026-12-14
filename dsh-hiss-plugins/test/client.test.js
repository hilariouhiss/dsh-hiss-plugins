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
/** The six feature rows the tab manages, in the order it lists them. */
const FEATURE_KEYS = ["project-mcp", "gitbash", "superpowers", "ponytail", "extend", "openspec"];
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
	{ entryId: "hiss-superpowers", moduleName: `${PACKAGE_ID}/superpowers`, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins-superpowers" },
	{ entryId: "hiss-project-mcp", moduleName: `${PACKAGE_ID}/project-mcp`, enabled: true, fiberPhase: "active", readOnlyReason: "unaddressable" },
	{ entryId: "hiss-ponytail", moduleName: `${PACKAGE_ID}/ponytail`, enabled: false, fiberPhase: "pending", patchId: "dsh-hiss-plugins-ponytail" },
	{ entryId: "hiss-extend", moduleName: `${PACKAGE_ID}/extend`, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins-extend" },
	{ entryId: "hiss-openspec", moduleName: `${PACKAGE_ID}/openspec`, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins-openspec" },
];

/** What those rows must become: this package's five features, in the tab's fixed order. */
const MAPPED = [
	{ entryId: "hiss-project-mcp", key: "project-mcp", enabled: true, toggleable: false, reason: "unaddressable" },
	{ entryId: "hiss-gitbash", key: "gitbash", enabled: false, toggleable: true, reason: undefined },
	{ entryId: "hiss-superpowers", key: "superpowers", enabled: true, toggleable: true, reason: undefined },
	{ entryId: "hiss-ponytail", key: "ponytail", enabled: false, toggleable: true, reason: undefined },
	{ entryId: "hiss-extend", key: "extend", enabled: true, toggleable: true, reason: undefined },
	{ entryId: "hiss-openspec", key: "openspec", enabled: true, toggleable: true, reason: undefined },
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
	const calls = { effects: [], injected: [], slotReturns: [], optionalInjected: [], registered: [], definitions: [], toggled: [], listed: 0, dictionaries: null, decorations: [] };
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
		remote: { pluginManager: manager },
		inject(services, callback) {
			calls.optionalInjected.push(services.join(","));
			return callback(ctx);
		},
		commandUi: {
			decorate(decoration) {
				calls.decorations.push(decoration);
				return () => {};
			},
		},
		contextMenus: { register() { return () => {}; } },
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
		load: async () => ({ autoInitOpenspec: false, autoInitCodegraph: true }),
		save: async () => ({ autoInitOpenspec: false, autoInitCodegraph: true }),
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
	assert.deepEqual(exported.inject, ["slots", "locale", "remote", "remote.pluginManager", "uiConversation"]);
});

test("apply registers the dictionaries, the chat projection, the tab, the settings page and the MCP overlay", () => {
	const { calls } = applyBundle();
	assert.deepEqual(calls.effects, ["hiss-plugins: dictionaries"]);
	assert.equal(calls.dictionaries.namespace, NS);
	assert.deepEqual(calls.injected, ["conversation.chat.node", "plugins.tab", "settings.section", "shell.overlay"]);
	assert.ok(calls.slotReturns.every((value) => typeof value === "function"), "each slot injection returns the disposer that owns it");
	assert.equal(calls.registered.length, 4);
	assert.equal(calls.definitions.length, 1);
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

test("a bare /mcp is decorated into a client dialog", () => {
	const { calls } = applyBundle();
	assert.deepEqual(calls.optionalInjected, ["commandUi"], "only the command surface is optional now");
	assert.equal(calls.decorations.length, 1);
	const [decoration] = calls.decorations;
	assert.equal(decoration.name, "mcp");
	assert.equal(decoration.ui.kind, "action");
	assert.equal(typeof decoration.ui.run, "function");
	assert.equal(decoration.available({ sessionId: "s1" }), true);
	assert.equal(typeof decoration.ui.run({ sessionId: "s1" }), "undefined", "opening the dialog submits nothing");
});

test("the dialog draws two columns, collapsed per server, with the add form behind a button", async () => {
	const realFetch = globalThis.fetch;
	globalThis.fetch = async () => ({
		ok: true,
		async json() {
			return { ok: true, value: {
				cwd: "proj",
				global: [
					{ name: "cg", managed: true, enabled: true, tools: [] },
					{ name: "matlab", managed: true, enabled: true, tools: [{ name: "mcp__matlab__a", enabled: true }, { name: "mcp__matlab__b", enabled: true }] },
				],
				local: [{ name: "fs", enabled: true, tools: [{ name: "mcp__fs__read", enabled: true }] }],
			} };
		},
	});
	try {
		const { calls } = applyBundle({ language: "zh" });
		calls.decorations[0].ui.run({ sessionId: "s1" });
		const dialog = calls.registered.find((entry) => entry.registration.id === "mcp.dialog");
		const pump = mountComponent(dialog.component, {});
		let tree = await pump.settle();
		const text0 = textOf(tree);
		assert.ok(text0.includes("全局 MCP"), "the left column is the global one");
		assert.ok(text0.includes("当前工作区 MCP"), "the right column is the workspace one");
		assert.ok(text0.includes("mcp__matlab__a") === false, "tool rows start collapsed");
		const labels = () => flatten(tree).filter((node) => node.type === "input" && node.props["aria-label"] !== undefined).map((node) => node.props["aria-label"]);
		assert.deepEqual(labels().sort(), ["开关服务器 cg", "开关服务器 fs", "开关服务器 matlab"].sort(), "each server has a master switch");
		assert.equal(flatten(tree).some((node) => node.props?.placeholder === "my-server"), false, "the add form is behind a button");
		const buttons = flatten(tree).filter((node) => node.type === "button");
		const refresh = buttons.find((node) => node.props["aria-label"] === "刷新");
		assert.ok(refresh, "the header carries a refresh button");
		const expand = buttons.find((node) => node.props["aria-label"] === "展开 matlab 的工具");
		assert.ok(expand, "each server can be expanded");
		const add = buttons.find((node) => node.props["aria-label"] === "添加 MCP");
		assert.ok(add, "the add form is opened by a button");
		expand.props.onClick();
		await pump.settle();
		tree = await pump.settle();
		assert.ok(textOf(tree).includes("mcp__matlab__a"), "expanding shows the tools");
		add.props.onClick();
		await pump.settle();
		assert.ok(flatten(await pump.settle()).some((node) => node.props?.placeholder === "my-server"), "the button opens the form");
	} finally {
		globalThis.fetch = realFetch;
	}
});

test("a broken project file is reported without blanking the dialog", async () => {
	const realFetch = globalThis.fetch;
	globalThis.fetch = async () => ({
		ok: true,
		async json() {
			return { ok: true, value: {
				cwd: "proj",
				global: [{ name: "cg", enabled: true, tools: [] }],
				local: [],
				workspaceError: ".mcp.json is not valid JSON",
			} };
		},
	});
	try {
		const { calls } = applyBundle();
		calls.decorations[0].ui.run({ sessionId: "s1" });
		const dialog = calls.registered.find((entry) => entry.registration.id === "mcp.dialog");
		const text = textOf(await mountComponent(dialog.component, {}).settle());
		assert.ok(text.includes("Global MCP"), "the global section still draws");
		assert.match(text, /not valid JSON/u);
	} finally {
		globalThis.fetch = realFetch;
	}
});

test("the /mcp dialog is the only shell overlay", () => {
	const { calls } = applyBundle();
	const ids = calls.registered.filter((entry) => entry.registration.name === "shell.overlay").map((entry) => entry.registration.id).sort();
	assert.deepEqual(ids, ["mcp.dialog"]);
	assert.equal(calls.registered.some((entry) => entry.registration.name === "main"), false, "the sidebar panel is gone");
	assert.equal(calls.registered.some((entry) => entry.registration.name === "sidebar.panellist"), false, "the sidebar row is gone");
	assert.equal(calls.registered.some((entry) => entry.registration.name === "contextMenu.icon"), false, "the workspace icon is gone");
});

test("a plugin command run is echoed as a chat node, so a never-messaged session renders the transcript", () => {
	const { calls } = applyBundle();
	const [definition] = calls.definitions;
	assert.equal(definition.kind, "hiss-command");
	assert.equal(definition.target, "chat");
	for (const name of ["init", "fix", "feat", "review", "openspec", "ponytail", "mcp"]) {
		const run = { type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name, args: name === "review" ? " 整个插件" : "" } };
		assert.deepEqual(definition.match(run), { id: "cmd-1", role: "start" }, `/${name} is echoed`);
	}
	const run = { type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name: "review", args: " 整个插件" } };
	assert.equal(definition.match({ type: "command/run", seq: 8, time: 1, data: { commandId: "cmd-3", name: "lan", args: "" } }), null, "the removed /lan command is not echoed");
	assert.equal(definition.match({ type: "command/run", seq: 6, time: 1, data: { commandId: "cmd-2", name: "goal" } }), null, "another plugin's command is not echoed");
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
			{ entryId: "other", moduleName: `${PACKAGE_ID}/project-mcp-extra`, enabled: true, fiberPhase: "active", patchId: "other" },
			{ entryId: "hiss-project-mcp", moduleName: `${PACKAGE_ID}/project-mcp`, enabled: true, fiberPhase: "active", patchId: "dsh-hiss-plugins-project-mcp" },
		]),
	});
	const rows = await faceOf(calls).list();
	assert.deepEqual(rows.map((row) => row.key), ["project-mcp"]);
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
	for (const copy of ["mounts the project's .mcp.json per session", "Git Bash shell on Windows", "always-on superpowers skill mandate", "ponytail adoption hint and /ponytail level switching", "host extension commands: /init, /fix, /feat and /review", "OpenSpec: detects the host openspec CLI, with /openspec and an install reminder"]) {
		assert.ok(text.includes(copy), `the card copy ${copy} is missing`);
	}
	assert.ok(text.includes("Enabled"));
	assert.ok(text.includes("Disabled"));
	assert.ok(text.includes("cannot be addressed"), "a read-only row states why it cannot move");
});

test("the Chinese dictionary resolves the tab copy too", async () => {
	const { calls } = applyBundle({ language: "zh" });
	const tab = mount(calls);
	const tree = await tab.settle();
	const text = textOf(tree);
	assert.ok(text.includes("按会话挂载项目 .mcp.json"));
	assert.ok(text.includes("Windows 上的 Git Bash shell"));
	assert.ok(text.includes("superpowers 技能常驻引导（任何回复前先检查并加载技能）"));
	assert.ok(text.includes("ponytail 采纳提示与 /ponytail 等级切换"));
	assert.ok(text.includes("宿主扩展命令：/init、/fix、/feat"));
	assert.ok(text.includes("OpenSpec：检测宿主 openspec CLI，/openspec 交给模型执行（未安装则提醒）"));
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
	await inputs[1].props.onChange({ currentTarget: { checked: false } });
	await tab.settle();
	assert.deepEqual(calls.toggled, [["hiss-gitbash", false]]);
	assert.equal(calls.listed, 2, "the page re-reads the host after a toggle");
});

test("a change that waits for a restart is reported to the reader", async () => {
	const { calls } = applyBundle({ setEnabled: () => changeOk("restart-required") });
	const tab = mount(calls);
	const inputs = flatten(await tab.settle()).filter((node) => node.type === "input");
	await inputs[1].props.onChange({ currentTarget: { checked: true } });
	const text = textOf(await tab.settle());
	assert.ok(text.includes("gitbash"));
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
	assert.equal(flatten(recovered).filter((node) => node.type === "input").length, 6, "six feature switches render after the retry");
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
	for (const name of ["load", "save", "loadGlobalRules", "saveGlobalRules", "loadWorkspaces", "loadProjectRules", "saveProjectRules"]) {
		assert.equal(typeof face[name], "function", `the face exposes ${name}`);
	}
});

test("the settings page renders the switches, the global editor and the project editor", async () => {
	const { calls } = applyBundle();
	const tree = await mountSettings(calls).settle();
	const text = textOf(tree);
	for (const copy of ["Automatic initialization", "Global settings", "Global rules", "Project settings", "Project rules", "Repo (C:/repo)"]) {
		assert.ok(text.includes(copy), `the page shows ${copy}`);
	}
	const headings = flatten(tree).filter((node) => node.type === "h2" || node.type === "h3").map((node) => node.props.children);
	assert.deepEqual(headings, ["dsh-hiss-plugins", "Automatic initialization", "Global settings", "Project settings"], "the page uses the native title and group-heading hierarchy");
	const switches = flatten(tree).filter((node) => node.type === "button" && node.props.role === "switch");
	assert.equal(switches.length, 2);
	assert.deepEqual(switches.map((node) => node.props["aria-checked"]), [false, true]);
	assert.deepEqual(switches.map((node) => node.props.type), ["button", "button"]);
	const areas = flatten(tree).filter((node) => node.type === "textarea");
	assert.deepEqual(areas.map((node) => node.props.value), ["old global", "old project"]);
	const select = flatten(tree).find((node) => node.type === "select");
	assert.ok(select, "the workspace picker renders");
	assert.equal(select.props.value, "w1");
	assert.equal(select.props["aria-label"], "Workspace");
});

test("the settings page persists the switches and both rules", async () => {
	const { calls } = applyBundle();
	const savedSettings = [];
	const savedGlobal = [];
	const savedProject = [];
	const pump = mountSettings(calls, {
		load: async () => ({ autoInitOpenspec: false, autoInitCodegraph: false }),
		save: async (key, value) => {
			savedSettings.push([key, value]);
			return { autoInitOpenspec: key === "autoInitOpenspec" ? value : false, autoInitCodegraph: key === "autoInitCodegraph" ? value : false };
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
	const switches = flatten(tree).filter((node) => node.type === "button" && node.props.role === "switch");
	await switches[0].props.onClick();
	tree = await pump.settle();
	assert.deepEqual(savedSettings, [["autoInitOpenspec", true]]);

	const globalArea = flatten(tree).find((node) => node.type === "textarea" && node.props["aria-label"] === "Global rules");
	globalArea.props.onChange({ currentTarget: { value: "new global" } });
	tree = await pump.settle();
	flatten(tree).find((node) => node.type === "button" && node.props["aria-label"] === "Save global rules").props.onClick();
	tree = await pump.settle();
	assert.deepEqual(savedGlobal, ["new global"]);
	assert.ok(textOf(tree).includes("Saved."));

	const select = flatten(tree).find((node) => node.type === "select");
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

test("a refused switch save is reported and leaves the switches standing", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, {
		load: async () => ({ autoInitOpenspec: false, autoInitCodegraph: false }),
		save: async () => {
			throw new Error("the host refused the request");
		},
	});
	const toggle = flatten(await pump.settle()).find((node) => node.type === "button" && node.props.role === "switch");
	await toggle.props.onClick();
	const tree = await pump.settle();
	assert.match(textOf(tree), /the host refused the request/u);
	assert.equal(flatten(tree).filter((node) => node.type === "button" && node.props.role === "switch").length, 2, "the page keeps both rows");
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
	assert.equal(flatten(tree).find((node) => node.type === "select"), undefined);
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
		await face.save("autoInitOpenspec", true);
		await face.loadGlobalRules();
		await face.saveGlobalRules("g");
		await face.loadWorkspaces();
		await face.loadProjectRules("w1");
		await face.saveProjectRules("w1", "p");
		assert.deepEqual(bodies.map((entry) => entry.body), [
			{ action: "read" },
			{ action: "set", key: "autoInitOpenspec", value: true },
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

test("a failed setting save names the setting, not its config key", async () => {
	const { calls } = applyBundle();
	const pump = mountSettings(calls, { save: async () => { throw new Error("disk full"); } });
	const switcher = flatten(await pump.settle()).find((node) => node.type === "button" && node.props.role === "switch");
	await switcher.props.onClick();
	const text = textOf(await pump.settle());
	assert.ok(text.includes("Initialize OpenSpec automatically"), text);
	assert.ok(!text.includes("autoInitOpenspec"), "the internal key stays out of the copy");
});

test("the workspace picker is locked while its rule saves", async () => {
	let release;
	const { calls } = applyBundle();
	const pump = mountSettings(calls, { saveProjectRules: () => new Promise((resolve) => { release = resolve; }) });
	const saveButton = flatten(await pump.settle()).find((node) => node.type === "button" && node.props["aria-label"] === "Save project rules");
	saveButton.props.onClick();
	const select = flatten(await pump.settle()).find((node) => node.type === "select");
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
	assert.ok(text.includes("项目 MCP"), text);
	assert.ok(text.includes("扩展命令"), text);
});

test("a server without tools is not called disconnected", async () => {
	const realFetch = globalThis.fetch;
	globalThis.fetch = async () => ({ ok: true, async json() { return { ok: true, value: { cwd: "proj", global: [{ name: "cg", managed: true, enabled: true, tools: [] }], local: [] } }; } });
	try {
		const { calls } = applyBundle();
		calls.decorations[0].ui.run({ sessionId: "s1" });
		const dialog = calls.registered.find((entry) => entry.registration.id === "mcp.dialog");
		const text = textOf(await mountComponent(dialog.component, {}).settle());
		assert.ok(text.includes("No tools (not connected, or the server exposes none)"), text);
		assert.ok(!text.includes("Not connected"), "a zero-tool server is a neutral state, not a disconnected one");
	} finally {
		globalThis.fetch = realFetch;
	}
});

test("closing the /mcp dialog returns focus to where it was", async () => {
	const realFetch = globalThis.fetch;
	const realDocument = globalThis.document;
	const focused = [];
	globalThis.document = { activeElement: { focus() { focused.push("previous"); } } };
	globalThis.fetch = async () => ({ ok: true, async json() { return { ok: true, value: { cwd: "proj", global: [], local: [] } }; } });
	try {
		const { calls } = applyBundle();
		calls.decorations[0].ui.run({ sessionId: "s1" });
		const dialog = calls.registered.find((entry) => entry.registration.id === "mcp.dialog");
		const pump = mountComponent(dialog.component, {});
		const close = flatten(await pump.settle()).find((node) => node.type === "button" && node.props.children === "Close");
		assert.ok(close, "the dialog has a close button");
		close.props.onClick();
		await pump.settle();
		assert.deepEqual(focused, ["previous"]);
	} finally {
		globalThis.document = realDocument;
		globalThis.fetch = realFetch;
	}
});
