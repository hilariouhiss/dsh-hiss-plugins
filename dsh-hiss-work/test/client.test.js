/**
 * The browser half's contract: the module-loader registration, the Settings section it
 * contributes, the command echo and the hidden command prompt.
 * @module dsh-hiss-work/test/client
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
/** The registration key: the client module system matches it against the Loader row's package. */
const PACKAGE_ID = "dsh-hiss-work";
/** Dictionary namespace the settings section registers and binds. */
const NS = "hissWork";
/** The settings route every browser-half request posts to. */
const ROUTE = "/hiss-work/settings";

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

/**
 * Run the bundle's apply against a fake context.
 * @param options - scripted catalog answers and the language the bound lookup resolves.
 * @returns the recorded calls.
 */
function applyBundle(options = {}) {
	const calls = { effects: [], injected: [], slotReturns: [], optionalInjected: [], registered: [], definitions: [], dictionaries: null, catalogCalls: 0 };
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
			get pluginManager() {
				throw new Error("the browser half must not touch remote.pluginManager");
			},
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
	assert.deepEqual(exported.inject, ["slots", "locale", "remote", "uiConversation", "remote.models"]);
	assert.equal(exported.inject.includes("remote.pluginManager"), false, "the browser half no longer injects the plugin manager");
});

test("apply registers the dictionaries, the chat projections and the settings page, with no Plugins-page tab", () => {
	const { calls } = applyBundle();
	assert.deepEqual(calls.effects, ["hiss-work: dictionaries"]);
	assert.equal(calls.dictionaries.namespace, NS);
	assert.deepEqual(calls.injected, ["conversation.chat.node", "settings.section"]);
	assert.deepEqual(calls.optionalInjected, [], "no removed /mcp command surface is injected");
	assert.ok(calls.slotReturns.every((value) => typeof value === "function"), "each slot injection returns the disposer that owns it");
	assert.equal(calls.registered.length, 2);
	assert.equal(calls.registered.some((entry) => entry.registration.name === "plugins.tab"), false, "this plugin contributes no tab of its own to the Plugins page");
	assert.equal(calls.registered.some((entry) => entry.registration.name === "shell.overlay"), false);
	assert.deepEqual(calls.registered.map((entry) => entry.registration.name).sort(), ["conversation.chat.node", "settings.section"]);
	assert.equal(calls.definitions.length, 2);
	assert.deepEqual(calls.definitions.map((definition) => definition.kind), ["hiss-command", "hiss-command-prompt"]);
});

test("a plugin command run is echoed as a chat node, so a never-messaged session renders the transcript", () => {
	const { calls } = applyBundle();
	const [definition] = calls.definitions;
	assert.equal(definition.kind, "hiss-command");
	assert.equal(definition.target, "chat");
	for (const name of ["init", "fix", "feat", "review", "hiss", "ponytail", "workflow"]) {
		const run = { type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name, args: name === "review" ? " 整个插件" : "" } };
		assert.deepEqual(definition.match(run), { id: "cmd-1", role: "start" }, `/${name} is echoed`);
	}
	const oldCommand = { type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-old", name: "openspec", args: "" } };
	assert.equal(definition.match(oldCommand), null, "the retired /openspec command is not echoed");
	assert.equal(definition.match({ type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name: "mcp", args: "" } }), null, "the removed /mcp command is not echoed");
	const run = { type: "command/run", seq: 5, time: 1, data: { commandId: "cmd-1", name: "review", args: " 整个插件" } };
	assert.equal(definition.match({ type: "command/run", seq: 8, time: 1, data: { commandId: "cmd-3", name: "lan", args: "" } }), null, "the removed /lan command is not echoed");
	assert.equal(definition.match({ type: "command/run", seq: 6, time: 1, data: { commandId: "cmd-2", name: "goal" } }), null, "another plugin's command is not echoed");
	assert.equal(definition.match({ type: "command/run", seq: 9, time: 1, data: { commandId: "cmd-4", name: "simplify", args: " README.md" } }), null, "/simplify is a native skill invocation, not a host command echo");
	assert.equal(definition.match({ type: "command/done", seq: 7, time: 1, data: { commandId: "cmd-1", kind: "success", text: "done" } }), null);
	assert.equal(definition.match({ type: "command/run", seq: 10, time: 1, data: { commandId: "cmd-5", name: "agents-md", args: "" } }), null, "the automatic maintenance notice has no command echo");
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
	const bare = { type: "command/run", seq: 9, time: 1, data: { commandId: "cmd-9", name: "hiss" } };
	assert.equal(definition.start({}, { ...definition.match(bare), event: bare }).text, "/hiss", "a bare command echoes its name alone");
});

test("a command prompt handed to the model is hidden instead of becoming a turn-trigger row", () => {
	const { calls } = applyBundle();
	const definition = calls.definitions.find((entry) => entry.kind === "hiss-command-prompt");
	assert.ok(definition, "the bundle registers the prompt suppression projection");
	assert.equal(definition.target, "chat");
	for (const kind of ["init", "fix", "feat", "review", "hiss", "workflow-migrate", "agents-md"]) {
		const event = { type: "user/message", seq: 10, time: 1, data: { id: `msg-${kind}`, content: [{ type: "text", text: "instructions" }], source: { kind, form: "notice", summary: "summary" } } };
		assert.deepEqual(definition.match(event), { id: `msg-${kind}`, role: "start", exclusive: true }, `the /${kind} prompt claims chat`);
	}
	const oldSource = { type: "user/message", seq: 10, time: 1, data: { id: "msg-openspec", content: [{ type: "text", text: "instructions" }], source: { kind: "openspec", form: "notice", summary: "summary" } } };
	assert.equal(definition.match(oldSource), null, "the retired openspec prompt source is not hidden");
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
	const maintenance = { type: "user/message", seq: 15, time: 1, data: { id: "msg-agents-md", content: [{ type: "text", text: "maintain AGENTS.md" }], source: { kind: "agents-md", form: "notice", summary: "Generate AGENTS.md for this repository" } } };
	const maintenanceMatch = { ...definition.match(maintenance), event: maintenance };
	assert.deepEqual(definition.match(maintenance), { id: "msg-agents-md", role: "start", exclusive: true }, "the queued maintenance notice claims chat exclusively");
	const maintenanceState = definition.start({}, maintenanceMatch);
	assert.equal(definition.buildViewNode({ key: "hiss-command-prompt:msg-agents-md", id: "msg-agents-md", start: maintenanceMatch, state: maintenanceState }), null, "the maintenance notice publishes no chat node");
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

test("the settings page registers under the package id in the settings slot", () => {
	const { calls } = applyBundle();
	const { registration, component } = settingsOf(calls);
	assert.equal(registration.id, "dsh-hiss-work");
	assert.equal(registration.order, 80);
	assert.equal(registration.locale, NS);
	assert.equal(registration.label(), "dsh-hiss-work");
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

/** One Extras switch row, labelled by its setting key. */
function extrasRow(tree, key) {
	return flatten(tree).find((node) => node.type === "label" && node.props?.["data-setting"] === key);
}

/** The checkbox inside one Extras switch row. */
function extrasCheckbox(tree, key) {
	const row = extrasRow(tree, key);
	return row === undefined ? undefined : flatten(row).find((node) => node.type === "input" && node.props.type === "checkbox");
}

test("the settings page renders one initialization selector, the global editor and the project editor", async () => {
	const { calls } = applyBundle();
	const tree = await mountSettings(calls).settle();
	const text = textOf(tree);
	for (const copy of ["Initialization", "Always", "Smart", "Off", "Global settings", "Global rules", "Project settings", "Project rules", "Repo (C:/repo)"]) {
		assert.ok(text.includes(copy), `the page shows ${copy}`);
	}
	const headings = flatten(tree).filter((node) => node.type === "h2" || node.type === "h3").map((node) => node.props.children);
	assert.deepEqual(headings, ["dsh-hiss-work", "Initialization", "Extras", "Subagents", "Global settings", "Project settings"], "the page uses the native title and group-heading hierarchy");
	const root = flatten(tree).find((node) => node.props?.["data-settings"] !== undefined);
	assert.equal(root.props["data-settings"], "hiss-work");
	const checkboxes = flatten(tree).filter((node) => node.type === "input" && node.props.type === "checkbox");
	assert.equal(checkboxes.length, 3, "the Extras group carries the three add-on switches");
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

test("the Extras group shows all three add-on switches with localized headings", async () => {
	for (const [language, heading, initHeading] of [["en", "Extras", "Initialization"], ["zh", "附加功能", "初始化"]]) {
		const { calls } = applyBundle({ language });
		const pump = mountSettings(calls, {
			load: async () => ({ initMode: "smart", conventionalCommits: true, keepAChangelog: true, autoAgentsMd: true }),
		});
		const tree = await pump.settle();
		const text = textOf(tree);
		assert.ok(text.includes(heading), `the ${language} page shows ${heading}`);
		const agentsLabel = language === "zh" ? "自动维护 AGENTS.md" : "Maintain AGENTS.md automatically";
		for (const label of ["Conventional Commits", "Keep a Changelog", agentsLabel]) {
			assert.ok(text.includes(label), `the ${language} page shows ${label}`);
		}
		const headings = flatten(tree).filter((node) => node.type === "h2" || node.type === "h3").map((node) => node.props.children);
		assert.equal(headings.indexOf(heading), headings.indexOf(initHeading) + 1, "Extras follows the initialization group");
		const rows = flatten(tree).filter((node) => node.type === "label" && typeof node.props?.["data-setting"] === "string" && node.props["data-setting"] !== "initMode");
		assert.deepEqual(rows.map((row) => row.props["data-setting"]), ["conventionalCommits", "keepAChangelog", "autoAgentsMd"], "autoAgentsMd follows keepAChangelog in the Extras group");
		for (const key of ["conventionalCommits", "keepAChangelog", "autoAgentsMd"]) {
			const row = extrasRow(tree, key);
			assert.ok(row, `${key} is a label row`);
			const checkbox = extrasCheckbox(tree, key);
			assert.ok(checkbox, `${key} has a checkbox`);
			assert.equal(checkbox.props.checked, true);
			assert.equal(checkbox.props.disabled, false);
		}
	}
	const dictionaries = applyBundle().calls.dictionaries.dictionaries;
	assert.equal(dictionaries.zh.extrasHeading, "附加功能");
	assert.equal(dictionaries.en.extrasHeading, "Extras");
	for (const copy of [dictionaries.zh, dictionaries.en]) {
		assert.equal(copy.settingConventionalCommitsLabel, "Conventional Commits");
		assert.equal(copy.settingKeepAChangelogLabel, "Keep a Changelog");
	}
	assert.equal(dictionaries.zh.settingAutoAgentsMdLabel, "自动维护 AGENTS.md");
	assert.equal(dictionaries.en.settingAutoAgentsMdLabel, "Maintain AGENTS.md automatically");
});

test("the Extras switches reflect saved booleans and save through the settings route", async () => {
	const realFetch = globalThis.fetch;
	const bodies = [];
	let stored = { initMode: "smart", conventionalCommits: true, keepAChangelog: true, autoAgentsMd: true };
	globalThis.fetch = async (url, init) => {
		const body = JSON.parse(init.body);
		bodies.push({ url, body });
		if (body.action === "read") return { ok: true, async json() { return { ok: true, value: stored }; } };
		if (body.action === "set") {
			stored = { ...stored, [body.key]: body.value };
			return { ok: true, async json() { return { ok: true, value: stored }; } };
		}
		throw new Error(`unexpected request: ${String(body.action)}`);
	};
	try {
		const { calls } = applyBundle();
		const face = settingsOf(calls).registration.inject();
		const pump = mountSettings(calls, { load: face.load, save: face.save });
		let tree = await pump.settle();
		assert.equal(extrasCheckbox(tree, "conventionalCommits").props.checked, true);
		assert.equal(extrasCheckbox(tree, "keepAChangelog").props.checked, true);
		assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, true);
		extrasCheckbox(tree, "conventionalCommits").props.onChange({ currentTarget: { checked: false } });
		tree = await pump.settle();
		assert.deepEqual(bodies.at(-1), { url: ROUTE, body: { action: "set", key: "conventionalCommits", value: false } });
		assert.equal(extrasCheckbox(tree, "conventionalCommits").props.checked, false);
		assert.equal(extrasCheckbox(tree, "keepAChangelog").props.checked, true, "the other switch keeps its value");
		extrasCheckbox(tree, "keepAChangelog").props.onChange({ currentTarget: { checked: false } });
		tree = await pump.settle();
		assert.deepEqual(bodies.at(-1), { url: ROUTE, body: { action: "set", key: "keepAChangelog", value: false } });
		assert.equal(extrasCheckbox(tree, "keepAChangelog").props.checked, false);
		extrasCheckbox(tree, "conventionalCommits").props.onChange({ currentTarget: { checked: true } });
		tree = await pump.settle();
		assert.deepEqual(bodies.at(-1), { url: ROUTE, body: { action: "set", key: "conventionalCommits", value: true } });
		assert.equal(extrasCheckbox(tree, "conventionalCommits").props.checked, true);
		assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, true, "the third switch keeps its value");
		extrasCheckbox(tree, "autoAgentsMd").props.onChange({ currentTarget: { checked: false } });
		tree = await pump.settle();
		assert.deepEqual(bodies.at(-1), { url: ROUTE, body: { action: "set", key: "autoAgentsMd", value: false } });
		assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, false);
		assert.equal(extrasCheckbox(tree, "keepAChangelog").props.checked, false, "the other switches keep their values");
		extrasCheckbox(tree, "autoAgentsMd").props.onChange({ currentTarget: { checked: true } });
		tree = await pump.settle();
		assert.deepEqual(bodies.at(-1), { url: ROUTE, body: { action: "set", key: "autoAgentsMd", value: true } });
		assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, true);
		assert.ok(bodies.every((entry) => entry.url === ROUTE));
		assert.deepEqual(stored, { initMode: "smart", conventionalCommits: true, keepAChangelog: false, autoAgentsMd: true });
	} finally {
		globalThis.fetch = realFetch;
	}
});

test("autoAgentsMd is checked when saved or absent, saves true and false, disables while pending and reports failure", async () => {
	const loaded = deferred();
	const { calls } = applyBundle();
	const saved = [];
	const pump = mountSettings(calls, {
		load: () => loaded.promise,
		save: (key, value) => {
			saved.push([key, value]);
			return gateFor(key, value);
		},
	});
	const gates = new Map();
	function gateFor(key, value) {
		const gate = deferred();
		gates.set(`${key}:${String(value)}`, gate);
		return gate.promise;
	}
	loaded.resolve({ initMode: "smart", conventionalCommits: true, keepAChangelog: true });
	let tree = await pump.settle();
	assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, true, "an absent value renders checked");
	extrasCheckbox(tree, "autoAgentsMd").props.onChange({ currentTarget: { checked: false } });
	tree = await pump.settle();
	assert.deepEqual(saved, [["autoAgentsMd", false]]);
	assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.disabled, true, "the pending switch is disabled");
	assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, true, "the saved value is shown until the host answers");
	assert.equal(extrasCheckbox(tree, "conventionalCommits").props.disabled, false, "the other switches stay usable");
	gates.get("autoAgentsMd:false").resolve({ initMode: "smart", conventionalCommits: true, keepAChangelog: true, autoAgentsMd: false });
	tree = await pump.settle();
	assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.disabled, false);
	assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, false, "a saved false renders unchecked");

	const failed = mountSettings(calls, {
		load: async () => ({ initMode: "smart", conventionalCommits: true, keepAChangelog: true, autoAgentsMd: false }),
		save: async (key, value) => {
			saved.push([key, value]);
			throw new Error("disk full");
		},
	});
	tree = await failed.settle();
	assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, false);
	extrasCheckbox(tree, "autoAgentsMd").props.onChange({ currentTarget: { checked: true } });
	tree = await failed.settle();
	assert.ok(textOf(tree).includes("Saving Maintain AGENTS.md automatically failed: disk full"));
	assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.checked, false, "the control reflects the previous saved value");
	assert.equal(extrasCheckbox(tree, "autoAgentsMd").props.disabled, false);
	assert.deepEqual(saved.at(-1), ["autoAgentsMd", true]);
});

test("an Extras switch disables while its save is pending and reports a failed save", async () => {
	const gate = deferred();
	const { calls } = applyBundle();
	const saved = [];
	const pump = mountSettings(calls, {
		load: async () => ({ initMode: "smart", conventionalCommits: true, keepAChangelog: false }),
		save: (key, value) => {
			saved.push([key, value]);
			return gate.promise;
		},
	});
	let tree = await pump.settle();
	assert.equal(extrasCheckbox(tree, "conventionalCommits").props.checked, true);
	assert.equal(extrasCheckbox(tree, "keepAChangelog").props.checked, false, "a saved false value renders unchecked");
	extrasCheckbox(tree, "keepAChangelog").props.onChange({ currentTarget: { checked: true } });
	tree = await pump.settle();
	assert.deepEqual(saved, [["keepAChangelog", true]]);
	assert.equal(extrasCheckbox(tree, "keepAChangelog").props.disabled, true, "the pending switch is disabled");
	assert.equal(extrasCheckbox(tree, "conventionalCommits").props.disabled, false, "the other switch stays usable");
	assert.equal(extrasCheckbox(tree, "keepAChangelog").props.checked, false, "the saved value is shown until the host answers");
	gate.resolve({ initMode: "smart", conventionalCommits: true, keepAChangelog: true });
	tree = await pump.settle();
	assert.equal(extrasCheckbox(tree, "keepAChangelog").props.disabled, false);
	assert.equal(extrasCheckbox(tree, "keepAChangelog").props.checked, true);

	const failed = mountSettings(calls, {
		load: async () => ({ initMode: "smart", conventionalCommits: true, keepAChangelog: true }),
		save: async (key, value) => {
			saved.push([key, value]);
			throw new Error("disk full");
		},
	});
	tree = await failed.settle();
	extrasCheckbox(tree, "conventionalCommits").props.onChange({ currentTarget: { checked: false } });
	tree = await failed.settle();
	assert.ok(textOf(tree).includes("Saving Conventional Commits failed: disk full"));
	assert.equal(extrasCheckbox(tree, "conventionalCommits").props.checked, true, "the control reflects the previous saved value");
	assert.equal(extrasCheckbox(tree, "conventionalCommits").props.disabled, false);
	assert.deepEqual(saved.at(-1), ["conventionalCommits", false]);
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

test("the dictionaries drop the Plugins-page tab and feature-switch copy", () => {
	const { calls } = applyBundle();
	const { dictionaries } = calls.dictionaries;
	for (const key of ["loading", "error", "retry", "empty", "enabledTag", "disabledTag", "toggleAria", "toggleFailed", "restartRequired", "reasonManagementRequired", "reasonUnaddressable", "reasonUnknown", "featureGitbashTitle", "featureGitbashDescription", "featureWorkflowTitle", "featureWorkflowDescription", "featurePonytailTitle", "featurePonytailDescription", "featureExtendTitle", "featureExtendDescription"]) {
		assert.equal(key in dictionaries.en, false, `unused tab key ${key} is gone from en`);
		assert.equal(key in dictionaries.zh, false, `unused tab key ${key} is gone from zh`);
	}
	assert.equal(dictionaries.zh.settingsLabel, "dsh-hiss-work");
	assert.equal(dictionaries.en.settingsLabel, "dsh-hiss-work");
});

test("the locale JSON files carry only the host-read display metadata", () => {
	for (const language of ["en", "zh"]) {
		const parsed = JSON.parse(readFileSync(join(HERE, "..", "locale", `${language}.json`), "utf8"));
		assert.deepEqual(Object.keys(parsed), ["meta"], "the browser half owns the UI copy; the JSON file only feeds the Plugins page");
		assert.equal(parsed.meta.title, "dsh-hiss-work");
		assert.equal(typeof parsed.meta.description, "string");
		assert.equal(parsed.meta.description.includes("开关"), false, "the zh display text names no feature switches");
		assert.equal(parsed.meta.description.toLowerCase().includes("switchable"), false, "the en display text names no feature switches");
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
		assert.ok(bodies.every((entry) => entry.url === ROUTE));
	} finally {
		globalThis.fetch = realFetch;
	}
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
