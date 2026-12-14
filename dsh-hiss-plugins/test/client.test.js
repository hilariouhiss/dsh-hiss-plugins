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
	const calls = { effects: [], injected: [], optionalInjected: [], registered: [], definitions: [], toggled: [], listed: 0, dictionaries: null, decorations: [], menuContributions: [] };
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
				return callback();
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
		contextMenus: {
			register(contribution) {
				calls.menuContributions.push(contribution);
				return () => {};
			},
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

/** The global settings main panel registration. */
function mainOf(calls) {
	return calls.registered.find((entry) => entry.registration.name === "main");
}

/** The global settings sidebar row registration. */
function panelRowOf(calls) {
	return calls.registered.find((entry) => entry.registration.name === "sidebar.panellist");
}

/** The project settings overlay registration. */
function projectOverlayOf(calls) {
	return calls.registered.find((entry) => entry.registration.name === "shell.overlay" && entry.registration.id === "hiss-project-settings");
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
	assert.deepEqual(calls.effects, ["hiss-plugins: dictionaries", "hiss-plugins: project settings menu"]);
	assert.equal(calls.dictionaries.namespace, NS);
	assert.deepEqual(calls.injected, ["conversation.chat.node", "plugins.tab", "settings.section", "main", "sidebar.panellist", "contextMenu.icon", "shell.overlay", "shell.overlay"]);
	assert.equal(calls.registered.length, 8);
	assert.equal(calls.menuContributions.length, 1);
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
	assert.deepEqual(calls.optionalInjected, ["commandUi", "contextMenus"], "the decorations need the command and workspace menu surfaces");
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

test("the MCP dialog and project settings are the shell overlays", () => {
	const { calls } = applyBundle();
	const ids = calls.registered.filter((entry) => entry.registration.name === "shell.overlay").map((entry) => entry.registration.id).sort();
	assert.deepEqual(ids, ["hiss-project-settings", "mcp.dialog"]);
});

test("a /mcp run projects a chat node, so a never-messaged session renders the transcript", () => {
	const { calls } = applyBundle();
	const [definition] = calls.definitions;
	assert.equal(definition.kind, "hiss-mcp-command");
	assert.equal(definition.target, "chat");
	const run = { type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name: "mcp", args: "" } };
	assert.deepEqual(definition.match(run), { id: "cmd-1", role: "start" });
	assert.equal(definition.match({ type: "command/run", seq: 8, time: 1, data: { commandId: "cmd-3", name: "lan", args: "" } }), null, "the removed /lan command is not projected");
	assert.equal(definition.match({ type: "command/run", seq: 6, time: 1, data: { commandId: "cmd-2", name: "goal" } }), null);
	assert.equal(definition.match({ type: "command/done", seq: 7, time: 1, data: { commandId: "cmd-1", kind: "success", text: "done" } }), null);
	const match = { ...definition.match(run), event: run };
	const state = definition.start({}, match);
	assert.equal(definition.update({ state }, {}), state, "the contract requires update; a second matching event never changes the state");
	const context = { key: "hiss-mcp-command:cmd-1", id: "cmd-1", start: match, matches: [match], state };
	const node = definition.buildViewNode(context);
	assert.equal(node.key, context.key);
	assert.equal(node.kind, "hiss-mcp-command");
	assert.notEqual(node.kind, "command", "command nodes alone leave the chat view inactive, which is the bug");
	assert.equal(node.target, "chat");
	assert.equal(node.visibility, "visible");
	assert.ok(node.anchorSeq < run.seq);
	assert.equal(node.data.commandId, "cmd-1");
});

test("the projection renders nothing: the generic command card keeps the report", () => {
	const { calls } = applyBundle();
	const entry = calls.registered.find((item) => item.registration.name === "conversation.chat.node");
	assert.equal(entry.registration.key, "hiss-mcp-command");
	assert.equal(entry.registration.locale, NS);
	assert.equal(entry.component(), null);
});

test("the inject face exposes the six feature keys in the tab's order", () => {
	const { calls } = applyBundle();
	const face = faceOf(calls);
	assert.deepEqual(face.features, FEATURE_KEYS);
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
	for (const copy of ["mounts the project's .mcp.json per session", "Git Bash shell on Windows", "always-on superpowers skill mandate", "ponytail adoption hint and /ponytail level switching", "host extension commands: /init, /fix and /feat", "OpenSpec: detects the host openspec CLI, with /openspec and an install reminder"]) {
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
	assert.equal(typeof face.load, "function");
	assert.equal(typeof face.save, "function");
});

test("the settings page shows both switches and persists a toggle", async () => {
	const { calls } = applyBundle();
	const { registration, component } = settingsOf(calls);
	const saved = [];
	const pump = mountComponent(component, {
		t: registration.inject().t,
		load: async () => ({ autoInitOpenspec: false, autoInitCodegraph: true }),
		save: async (key, value) => {
			saved.push([key, value]);
			return { autoInitOpenspec: true, autoInitCodegraph: true };
		},
		close() {},
	});
	const tree = await pump.settle();
	assert.ok(textOf(tree).includes("Automatic initialization"));
	const inputs = flatten(tree).filter((node) => node.type === "input");
	assert.equal(inputs.length, 2);
	assert.deepEqual(inputs.map((node) => node.props.checked), [false, true]);
	await inputs[0].props.onChange({ currentTarget: { checked: true } });
	const updated = await pump.settle();
	assert.deepEqual(saved, [["autoInitOpenspec", true]]);
	assert.deepEqual(flatten(updated).filter((node) => node.type === "input").map((node) => node.props.checked), [true, true]);
});

test("a refused save is reported and leaves the switches standing", async () => {
	const { calls } = applyBundle();
	const { registration, component } = settingsOf(calls);
	const pump = mountComponent(component, {
		t: registration.inject().t,
		load: async () => ({ autoInitOpenspec: false, autoInitCodegraph: false }),
		save: async () => {
			throw new Error("the host refused the request");
		},
		close() {},
	});
	const input = flatten(await pump.settle()).find((node) => node.type === "input");
	await input.props.onChange({ currentTarget: { checked: true } });
	const text = textOf(await pump.settle());
	assert.match(text, /the host refused the request/u);
	assert.equal(flatten(await pump.settle()).filter((node) => node.type === "input").length, 2, "the page keeps both rows");
});

test("a failed load shows the diagnostic instead of the switches", async () => {
	const { calls } = applyBundle();
	const { registration, component } = settingsOf(calls);
	const pump = mountComponent(component, {
		t: registration.inject().t,
		load: async () => {
			throw new Error("settings.json is unreadable");
		},
		save: async () => {
			throw new Error("unused");
		},
		close() {},
	});
	const tree = await pump.settle();
	assert.match(textOf(tree), /settings\.json is unreadable/u);
	assert.equal(flatten(tree).filter((node) => node.type === "input").length, 0);
});

test("the settings page shows its loading line until the host answers", async () => {
	const { calls } = applyBundle();
	const { registration, component } = settingsOf(calls);
	const pump = mountComponent(component, {
		t: registration.inject().t,
		load: () => new Promise(() => {}),
		save: async () => ({ autoInitOpenspec: false, autoInitCodegraph: false }),
		close() {},
	});
	const tree = await pump.settle();
	assert.ok(textOf(tree).includes("Reading settings…"));
	assert.equal(flatten(tree).filter((node) => node.type === "input").length, 0);
});

test("the inlined dictionaries stay in sync with the locale JSON files", () => {
	const { calls } = applyBundle();
	const { namespace, dictionaries } = calls.dictionaries;
	assert.equal(namespace, NS);
	assert.deepEqual(Object.keys(dictionaries.en).sort(), Object.keys(dictionaries.zh).sort());
	for (const language of ["en", "zh"]) {
		const parsed = JSON.parse(readFileSync(join(HERE, "..", "locale", `${language}.json`), "utf8"));
		assert.equal(typeof parsed.meta?.title, "string", `locale/${language}.json carries meta.title`);
		assert.equal(typeof parsed.meta?.description, "string", `locale/${language}.json carries meta.description`);
		delete parsed.meta;
		assert.deepEqual(parsed, dictionaries[language], `locale/${language}.json mirrors the inlined dictionary`);
		for (const [key, value] of Object.entries(dictionaries[language])) {
			assert.equal(typeof value, "string", `dictionary entry ${key} is a string`);
			assert.notEqual(value, "", `dictionary entry ${key} is not empty`);
		}
	}
});
test("the global settings row and main panel share one id", () => {
	const { calls } = applyBundle();
	const main = mainOf(calls);
	const row = panelRowOf(calls);
	assert.equal(main.registration.key, "hiss-global-settings");
	assert.equal(row.registration.id, "hiss-global-settings");
	assert.equal(row.registration.order, 20);
	assert.equal(row.registration.locale, NS);
	assert.equal(row.registration.label(), "Global settings");
	assert.equal(typeof main.component, "function");
	const icon = row.component({ size: 16, active: false });
	assert.equal(icon.type, "svg");
});

test("the global settings panel loads and saves the global rule", async () => {
	const { calls } = applyBundle();
	const main = mainOf(calls);
	const face = main.registration.inject();
	const saved = [];
	const pump = mountComponent(main.component, {
		t: face.t,
		load: async () => ({ content: "old global", storePath: "C:/home/.dsh/hiss-rules.json" }),
		save: async (content) => {
			saved.push(content);
			return { content, storePath: "C:/home/.dsh/hiss-rules.json" };
		},
	});
	const tree = await pump.settle();
	assert.ok(textOf(tree).includes("Global settings"));
	assert.ok(textOf(tree).includes("Global rules"));
	const heading = flatten(tree).find((node) => node.type === "h1");
	assert.equal(heading.props.style.fontSize, "20px");
	const textarea = flatten(tree).find((node) => node.type === "textarea");
	assert.equal(textarea.props.value, "old global");
	textarea.props.onChange({ currentTarget: { value: "new global" } });
	await pump.settle();
	const button = flatten(await pump.settle()).find((node) => node.type === "button" && node.props["aria-label"] === "Save global rules");
	button.props.onClick();
	const updated = await pump.settle();
	assert.deepEqual(saved, ["new global"]);
	assert.ok(textOf(updated).includes("Saved."));
});

test("the workspace menu opens project settings and saves its rule", async () => {
	const { calls } = applyBundle();
	const [menu] = calls.menuContributions;
	assert.equal(menu.target, "workspace");
	assert.equal(menu.order, 200);
	const actions = menu.resolve({ workspaceId: "w1", path: "C:/repo", displayTitle: "Repo" });
	assert.equal(actions.length, 1);
	assert.equal(actions[0].label, "Project settings");
	assert.deepEqual(actions[0].icon, { key: "hiss.projectSettings" });
	const icon = calls.registered.find((entry) => entry.registration.name === "contextMenu.icon");
	assert.equal(icon.registration.key, "hiss.projectSettings");
	assert.equal(icon.component({ size: 16 }).type, "svg");
	actions[0].run();
	const overlay = projectOverlayOf(calls);
	const face = overlay.registration.inject();
	assert.equal(face.store.get().open, true);
	const saved = [];
	const pump = mountComponent(overlay.component, {
		t: face.t,
		store: face.store,
		load: async (workspaceId) => {
			assert.equal(workspaceId, "w1");
			return { content: "old project", storePath: "C:/home/.dsh/hiss-rules.json", workspace: { id: "w1", title: "Repo", path: "C:/repo" } };
		},
		save: async (workspaceId, content) => {
			saved.push([workspaceId, content]);
			return { content, storePath: "C:/home/.dsh/hiss-rules.json", workspace: { id: "w1", title: "Repo", path: "C:/repo" } };
		},
	});
	const tree = await pump.settle();
	assert.ok(textOf(tree).includes("Project settings"));
	assert.ok(textOf(tree).includes("Project rules"));
	assert.ok(textOf(tree).includes("Repo"));
	const dialog = flatten(tree).find((node) => node.props?.role === "dialog");
	assert.match(dialog.props.style.background, /bg-layer-2/u);
	assert.doesNotMatch(dialog.props.style.background, /#fff/iu);
	const textarea = flatten(tree).find((node) => node.type === "textarea");
	assert.equal(textarea.props.value, "old project");
	assert.match(textarea.props.style.fontFamily, /--dsw-font-family/u);
	assert.equal(textarea.props.style.fontSize, "14px");
	textarea.props.onChange({ currentTarget: { value: "new project" } });
	await pump.settle();
	const button = flatten(await pump.settle()).find((node) => node.type === "button" && node.props["aria-label"] === "Save project rules");
	button.props.onClick();
	await pump.settle();
	assert.deepEqual(saved, [["w1", "new project"]]);
});

test("the rules face sends the host rule actions", async () => {
	const realFetch = globalThis.fetch;
	const bodies = [];
	globalThis.fetch = async (url, init) => {
		bodies.push({ url, body: JSON.parse(init.body) });
		return { ok: true, async json() { return { ok: true, value: { content: "", storePath: "p" } }; } };
	};
	try {
		const { calls } = applyBundle();
		const globalFace = mainOf(calls).registration.inject();
		const projectFace = projectOverlayOf(calls).registration.inject();
		await globalFace.load();
		await globalFace.save("g");
		await projectFace.load("w1");
		await projectFace.save("w1", "p");
		assert.deepEqual(bodies.map((entry) => entry.body), [
			{ action: "read-rules", scope: "global" },
			{ action: "write-rules", scope: "global", content: "g" },
			{ action: "read-rules", scope: "project", workspaceId: "w1" },
			{ action: "write-rules", scope: "project", workspaceId: "w1", content: "p" },
		]);
		assert.ok(bodies.every((entry) => entry.url === "/hiss-plugins/settings"));
	} finally {
		globalThis.fetch = realFetch;
	}
});