import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { apply, depsFor, mountProjectMcp } from "../../lib/project-mcp/index.js";
import { readState } from "../../lib/project-mcp/state.js";

/** A project directory holding one `.mcp.json` with the given raw text. */
function projectWith(text) {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	mkdirSync(join(root, ".git"), { recursive: true });
	writeFileSync(join(root, ".mcp.json"), text);
	return root;
}

/** A project directory whose `.mcp.json` declares the given servers. */
function projectWithServers(servers) {
	return projectWith(JSON.stringify({ mcpServers: servers }));
}

/**
 * Stand in for one live agent: the session cwd the plugin reads, plus the
 * scoped context it mounts into.
 * @param {string} [cwd] - the session directory, or omitted for no cwd.
 * @param {{ failOn?: string }} [options] - server name whose mount should reject.
 */
function fakeAgent(cwd, options = {}) {
	const mounted = [];
	const agent = {
		id: "agent-1",
		session: { header: cwd === undefined ? {} : { cwd } },
		ctx: {
			plugin(plugin, config) {
				if (options.failOn !== undefined && config.serverName === options.failOn) {
					return Promise.reject(new Error("bridge refused to activate"));
				}
				mounted.push({ plugin, config });
				return Promise.resolve();
			},
		},
	};
	return { agent, mounted };
}

/**
 * Stand in for the host context: warnings, the command registry, the tool
 * registry, and an `inject` that resolves immediately because the fake host
 * already has every service the command asks for.
 * @param {{ toolNames?: string[] }} [options] - tools the agent's registry shows.
 */
function fakeContext(options = {}) {
	const warnings = [];
	const registered = [];
	const toolScopes = [];
	const toolNames = options.toolNames ?? [];
	const ctx = {
		warnings,
		registered,
		toolScopes,
		logger: {
			warn(message) {
				warnings.push(String(message));
			},
		},
		tools: {
			getAll(scope) {
				toolScopes.push(scope);
				return toolNames.map((name) => ({ name }));
			},
		},
		commands: {
			register(definition) {
				registered.push(definition);
			},
		},
		inject(_services, callback) {
			callback(ctx);
		},
	};
	return ctx;
}

/** A host context with the agent registry `apply` wires into. */
function fakeHost(options = {}) {
	return { ...fakeContext(options), agents: { list: () => [] }, on() {} };
}

/** One `/mcp` invocation from a session in `cwd`. */
function commandInvocation(cwd, rawInput = "") {
	return {
		rawInput,
		agent: { id: "agent-1", session: { header: cwd === undefined ? {} : { cwd } } },
		attachments: [],
		signal: new AbortController().signal,
	};
}

/** Load the plugin into a fake host and return the registered `/mcp` command. */
function loadCommand(options = {}) {
	const ctx = fakeHost(options);
	apply(ctx);
	const command = ctx.registered.find((definition) => definition.name === "mcp");
	assert.ok(command, "the row must register the /mcp command");
	return { ctx, command };
}

/** Poll until `ready` holds, so a background sweep needs no fixed sleep. */
async function waitFor(ready) {
	for (let attempt = 0; attempt < 200; attempt += 1) {
		if (ready()) return;
		await new Promise((resolve) => setTimeout(resolve, 5));
	}
	throw new Error("condition never became true");
}

test("mountProjectMcp mounts every server of the session's project into the agent scope", async () => {
	const cwd = projectWithServers({
		fs: { command: "npx", args: ["-y", "server-fs"] },
		web: { type: "http", url: "https://example.com/mcp" },
	});
	const { agent, mounted } = fakeAgent(cwd);

	const count = await mountProjectMcp(fakeContext(), agent);

	assert.equal(count, 2);
	assert.deepEqual(
		mounted.map((entry) => entry.config.transport),
		["stdio", "streamable-http"],
	);
	assert.deepEqual(
		mounted.map((entry) => entry.config.serverName),
		["fs", "web"],
	);
	for (const entry of mounted) {
		assert.equal(typeof entry.plugin.apply, "function", "mounts the host bridge module");
		assert.deepEqual(entry.plugin.inject, ["tools"], "mounts the bridge, not a look-alike");
	}
});

test("mountProjectMcp does nothing when the session has no working directory", async () => {
	const { agent, mounted } = fakeAgent(undefined);

	assert.equal(await mountProjectMcp(fakeContext(), agent), 0);
	assert.deepEqual(mounted, []);
});

test("mountProjectMcp does nothing when the project has no .mcp.json", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	mkdirSync(join(root, ".git"), { recursive: true });
	const { agent, mounted } = fakeAgent(root);

	assert.equal(await mountProjectMcp(fakeContext(), agent), 0);
	assert.deepEqual(mounted, []);
});

test("mountProjectMcp keeps mounting after one server fails to load", async () => {
	const cwd = projectWithServers({ broken: { command: "npx" }, working: { command: "npx" } });
	const { agent, mounted } = fakeAgent(cwd, { failOn: "broken" });
	const ctx = fakeContext();

	assert.equal(await mountProjectMcp(ctx, agent), 1);
	assert.deepEqual(
		mounted.map((entry) => entry.config.serverName),
		["working"],
	);
	assert.equal(ctx.warnings.length, 1);
	assert.match(ctx.warnings[0], /broken/);
});

test("mountProjectMcp reports an unusable server name instead of throwing", async () => {
	const cwd = projectWithServers({ "not a valid name": { command: "npx" } });
	const { agent, mounted } = fakeAgent(cwd);
	const ctx = fakeContext();

	assert.equal(await mountProjectMcp(ctx, agent), 0);
	assert.deepEqual(mounted, []);
	assert.equal(ctx.warnings.length, 1);
	assert.match(ctx.warnings[0], /not a valid name/);
});

test("mountProjectMcp reports a malformed config without failing the session", async () => {
	const cwd = projectWith("{ not json");
	const { agent, mounted } = fakeAgent(cwd);
	const ctx = fakeContext();

	assert.equal(await mountProjectMcp(ctx, agent), 0);
	assert.deepEqual(mounted, []);
	assert.equal(ctx.warnings.length, 1);
	assert.match(ctx.warnings[0], /not valid JSON/);
});

test("mountProjectMcp warns by name for each skipped server", async () => {
	const cwd = projectWithServers({ modern: { type: "sse", url: "https://example.com/sse" } });
	const { agent, mounted } = fakeAgent(cwd);
	const ctx = fakeContext();

	assert.equal(await mountProjectMcp(ctx, agent), 0);
	assert.deepEqual(mounted, []);
	assert.equal(ctx.warnings.length, 1);
	assert.match(ctx.warnings[0], /modern/);
});

test("apply mounts the project's servers for every agent created afterwards", async () => {
	const cwd = projectWithServers({ fs: { command: "npx" } });
	const listeners = new Map();
	const ctx = {
		...fakeContext(),
		agents: { list: () => [] },
		on(event, listener) {
			listeners.set(event, listener);
		},
	};
	apply(ctx);
	const { agent, mounted } = fakeAgent(cwd);

	await listeners.get("agent/created")({ agent });

	assert.deepEqual(
		mounted.map((entry) => entry.config.serverName),
		["fs"],
	);
});

test("apply mounts for agents that already exist when the plugin loads", async () => {
	const cwd = projectWithServers({ fs: { command: "npx" } });
	const { agent, mounted } = fakeAgent(cwd);
	const ctx = {
		...fakeContext(),
		agents: { list: () => [agent] },
		on() {},
	};

	apply(ctx);
	await waitFor(() => mounted.length > 0);

	assert.deepEqual(
		mounted.map((entry) => entry.config.serverName),
		["fs"],
	);
});

test("apply never lets a mounting failure escape the creation listener", async () => {
	const cwd = projectWithServers({ fs: { command: "npx" } });
	const listeners = new Map();
	const ctx = {
		...fakeContext(),
		agents: { list: () => [] },
		on(event, listener) {
			listeners.set(event, listener);
		},
	};
	apply(ctx);
	const { agent } = fakeAgent(cwd);
	agent.ctx.plugin = () => {
		throw new Error("bridge refused to activate");
	};

	await assert.doesNotReject(() => listeners.get("agent/created")({ agent }));
	assert.equal(ctx.warnings.length, 1);
	assert.match(ctx.warnings[0], /fs/);
});

test("/mcp reports connected, skipped, unusable, and other servers", async () => {
	const cwd = projectWithServers({
		fs: { command: "npx" },
		web: { type: "http", url: "https://example.com/mcp" },
		broken: {},
		"bad name": { command: "npx" },
	});
	const { command, ctx } = loadCommand({
		toolNames: ["mcp__fs__read", "mcp__fs__write", "mcp__web__search", "mcp__matlab__run", "read"],
	});
	const invocation = commandInvocation(cwd);

	const result = await command.handler(invocation);

	assert.equal(result.kind, "success");
	assert.match(result.text, /^MCP servers for .*\.mcp\.json:$/mu);
	assert.match(result.text, /^- fs: connected, 2 tools$/mu);
	assert.match(result.text, /^- web: connected, 1 tool$/mu);
	assert.match(result.text, /^- broken: skipped - "broken": command/mu);
	assert.match(result.text, /^- bad name: unusable - /mu);
	assert.match(result.text, /^Other MCP tools in this session: 1 \(servers configured outside this project\)\.$/mu);
	assert.deepEqual(ctx.toolScopes, [invocation.agent], "status is read from this agent's own tool view");
});

test("/mcp reports a declared server with no live tools", async () => {
	const cwd = projectWithServers({ memory: { command: "npx" } });
	const { command } = loadCommand({ toolNames: ["mcp__matlab__run"] });

	const result = await command.handler(commandInvocation(cwd));

	assert.equal(result.kind, "success");
	assert.match(result.text, /^- memory: no tools \(not connected, or the server exposes none\)$/mu);
	assert.match(result.text, /^Other MCP tools in this session: 1 \(servers configured outside this project\)\.$/mu);
});

test("/mcp reports a project config that declares no servers", async () => {
	const cwd = projectWith("{}");
	const { command } = loadCommand();

	const result = await command.handler(commandInvocation(cwd));

	assert.equal(result.kind, "success");
	assert.match(result.text, /^- none declared$/mu);
	assert.doesNotMatch(result.text, /Other MCP tools/);
});

test("/mcp reports a missing project config and the session's other MCP tools", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	mkdirSync(join(root, ".git"), { recursive: true });
	const { command } = loadCommand({ toolNames: ["mcp__matlab__run", "mcp__ghost__explore", "read"] });

	const result = await command.handler(commandInvocation(root));

	assert.equal(result.kind, "success");
	assert.equal(
		result.text,
		`No .mcp.json found for this project (${root}).\n\nOther MCP tools in this session: 2 (servers configured outside this project).`,
	);
});

test("/mcp reports a malformed config as an error", async () => {
	const cwd = projectWith("{ not json");
	const { command } = loadCommand();

	const result = await command.handler(commandInvocation(cwd));

	assert.equal(result.kind, "error");
	assert.match(result.text, /not valid JSON/);
});

test("/mcp rejects arguments", async () => {
	const cwd = projectWithServers({ fs: { command: "npx" } });
	const { command, ctx } = loadCommand({ toolNames: ["mcp__fs__read"] });

	const result = await command.handler(commandInvocation(cwd, " extra"));

	assert.deepEqual(result, { kind: "error", text: "Usage: /mcp (no arguments)" });
	assert.deepEqual(ctx.toolScopes, [], "a usage error must not touch the tool registry");
});

test("/mcp reports a session without a working directory", async () => {
	const { command, ctx } = loadCommand({ toolNames: ["mcp__fs__read"] });

	const result = await command.handler(commandInvocation(undefined));

	assert.deepEqual(result, {
		kind: "error",
		text: "No session working directory; no project MCP servers are mounted.",
	});
	assert.deepEqual(ctx.toolScopes, []);
});
/**
 * A host with two live agents in one workspace, enough to exercise the dialog
 * operations without any real MCP bridge.
 * @param {string} cwd - the shared working directory.
 * @param {{ globalTools?: string[], agentTools?: string[], plugin?: Function }} [options]
 * @returns the recorded calls and the two agents.
 */
function workspaceHost(cwd, options = {}) {
	const globalTools = options.globalTools ?? ["mcp__cg__x", "read"];
	const agentTools = options.agentTools ?? globalTools;
	const calls = { restrict: [], plugin: [], disposed: [], settings: [] };
	const makeAgent = (id) => {
		const agent = {
			id,
			session: { header: { cwd } },
			ctx: {
				tools: {
					restrict(filter) {
						calls.restrict.push([id, filter.deny]);
						return () => calls.disposed.push([id, "restrict"]);
					},
				},
				plugin(_plugin, _config) {
					calls.plugin.push([id, _config.serverName]);
					if (options.plugin !== undefined) return options.plugin(calls, id, _config);
					return Promise.resolve({ dispose() { calls.disposed.push([id, _config.serverName]); } });
				},
			},
		};
		return agent;
	};
	const agents = [makeAgent("s1"), makeAgent("s2")];
	const ctx = {
		agents: {
			get: (id) => agents.find((agent) => agent.id === id),
			list: () => agents,
		},
		tools: {
			getAll: (scope) => (scope === undefined ? globalTools : agentTools).map((name) => ({ name })),
		},
		settings: {
			update(ns, patch) {
				calls.settings.push([ns, patch]);
				options.onSettings?.(ns, patch);
				return Promise.resolve();
			},
		},
		mcpManager: { list: () => (options.managerList?.() ?? [{ name: "cg" }]) },
		get(key) {
			return this[key];
		},
		logger: { warn() {}, info() {}, error() {} },
	};
	return { ctx, calls, agents };
}

/** A project directory holding one `.mcp.json` with the given servers. */
function dialogProject(servers) {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-dialog-"));
	mkdirSync(join(root, ".git"), { recursive: true });
	writeFileSync(join(root, ".mcp.json"), JSON.stringify({ mcpServers: servers }));
	return root;
}

test("set-tool refuses a name that is not an MCP tool", async () => {
	const cwd = dialogProject({});
	const dir = mkdtempSync(join(tmpdir(), "project-mcp-state-"));
	const path = join(dir, "state.json");
	const { ctx } = workspaceHost(cwd);
	await assert.rejects(() => depsFor(ctx, { path }).setTool("s1", "read", false), /is not an MCP tool name/u);
	assert.deepEqual(await readState(path), { workspaces: {} }, "nothing was remembered");
});

test("set-tool hides the tool from every agent in the workspace", async () => {
	const cwd = dialogProject({});
	const dir = mkdtempSync(join(tmpdir(), "project-mcp-state-"));
	const { ctx, calls } = workspaceHost(cwd);
	await depsFor(ctx, { path: join(dir, "state.json") }).setTool("s1", "mcp__cg__x", false);
	assert.deepEqual(calls.restrict, [["s1", ["mcp__cg__x"]], ["s2", ["mcp__cg__x"]]]);
});

test("set-server mounts and unmounts every agent in the workspace", async () => {
	const cwd = dialogProject({ fs: { command: "npx" } });
	const dir = mkdtempSync(join(tmpdir(), "project-mcp-state-"));
	const deps = depsFor(workspaceHost(cwd).ctx, { path: join(dir, "state.json") });
	const { ctx: host, calls } = workspaceHost(cwd);
	const bound = depsFor(host, { path: join(dir, "state.json") });
	await bound.setServer("s1", "fs", true);
	assert.deepEqual(calls.plugin, [["s1", "fs"], ["s2", "fs"]]);
	await bound.setServer("s1", "fs", false);
	assert.deepEqual(calls.disposed, [["s1", "fs"], ["s2", "fs"]]);
});

test("two switches in flight both land", async () => {
	const cwd = dialogProject({});
	const dir = mkdtempSync(join(tmpdir(), "project-mcp-state-"));
	const path = join(dir, "state.json");
	const { ctx } = workspaceHost(cwd, { agentTools: ["mcp__cg__x", "mcp__cg__y"], globalTools: ["mcp__cg__x", "mcp__cg__y"] });
	const deps = depsFor(ctx, { path });
	await Promise.all([deps.setTool("s1", "mcp__cg__x", false), deps.setTool("s1", "mcp__cg__y", false)]);
	const state = await readState(path);
	assert.deepEqual(state.workspaces[Object.keys(state.workspaces)[0]].disabledTools.sort(), ["mcp__cg__x", "mcp__cg__y"]);
});

test("a second wire does not remount servers a live agent already carries", async () => {
	const cwd = dialogProject({ fs: { command: "npx" } });
	const { agent, mounted } = fakeAgent(cwd);
	await mountProjectMcp(fakeContext(), agent);
	const second = await mountProjectMcp(fakeContext(), agent);
	assert.equal(mounted.length, 1, "the bridge is mounted once");
	assert.equal(second, 0, "the second pass adds nothing");
});
test("the dialog route reads tools only through its own injection", async () => {
	const cwd = dialogProject({ fs: { command: "npx" } });
	const handlers = [];
	const agent = {
		id: "s1",
		session: { header: { cwd } },
		ctx: { plugin: async () => ({ dispose() {} }), tools: { restrict: () => () => {} } },
	};
	const tools = { getAll: () => [{ name: "mcp__cg__x" }] };
	const webServer = { register(route) { handlers.push(route.handler); return () => {}; } };
	const base = {
		agents: { list: () => [agent], get: () => agent },
		logger: { warn() {}, info() {}, error() {} },
		on() {},
		effect(callback) { return callback(); },
		get(key) {
			if (key === "webServer") return webServer;
			return undefined;
		},
		inject(services, callback) {
			const derived = Object.create(base);
			const give = (name, value) => Object.defineProperty(derived, name, { value, configurable: true, writable: true });
			if (services.includes("tools")) give("tools", tools);
			if (services.includes("webServer")) give("webServer", webServer);
			if (services.includes("commands")) give("commands", { register() {} });
			return callback(derived);
		},
	};
	// Cordis refuses `ctx.tools` on a fiber that did not inject it: the bug this pins.
	Object.defineProperty(base, "tools", { get() { throw new Error("cannot get property \"tools\" without inject"); } });
	apply(base);
	assert.equal(handlers.length, 1, "the dialog route is mounted");
	const request = {
		method: "POST",
		async *[Symbol.asyncIterator]() {
			yield Buffer.from(JSON.stringify({ action: "status", sessionId: "s1" }));
		},
	};
	const response = { code: undefined, body: undefined, writeHead(code) { this.code = code; }, end(body) { this.body = body; } };
	await handlers[0](request, response);
	assert.equal(response.code, 200);
	const answer = JSON.parse(response.body);
	assert.equal(answer.ok, true, JSON.stringify(answer));
	assert.equal(answer.value.cwd, cwd);
});
test("a global server switch writes the manager entry", async () => {
	const cwd = dialogProject({});
	const dir = mkdtempSync(join(tmpdir(), "project-mcp-state-"));
	const { ctx, calls } = workspaceHost(cwd);
	const view = await depsFor(ctx, { path: join(dir, "state.json") }).setGlobalServer("s1", "cg", false);
	assert.deepEqual(calls.settings, [["mcp-manager", { servers: { cg: { enabled: false } } }]]);
	assert.equal(view.global[0].name, "cg");
});

test("a switch on an unmanaged global server is refused", async () => {
	const cwd = dialogProject({});
	const dir = mkdtempSync(join(tmpdir(), "project-mcp-state-"));
	const { ctx, calls } = workspaceHost(cwd);
	await assert.rejects(() => depsFor(ctx, { path: join(dir, "state.json") }).setGlobalServer("s1", "ghost", false), /not a server this profile manages/u);
	assert.deepEqual(calls.settings, []);
});

test("promote registers the server globally and leaves the workspace copy alone", async () => {
	const cwd = dialogProject({ matlab: { command: "npx", args: ["-y", "m"] } });
	const dir = mkdtempSync(join(tmpdir(), "project-mcp-state-"));
	const path = join(dir, "state.json");
	const registered = [];
	const { ctx, calls } = workspaceHost(cwd, {
		managerList: () => (registered.length === 0 ? [{ name: "cg" }] : [{ name: "cg" }, { name: "matlab" }]),
		onSettings: () => registered.push("matlab"),
		agentTools: ["mcp__cg__x", "mcp__matlab__m"],
	});
	const view = await depsFor(ctx, { path }).promote("s1", "matlab");
	assert.deepEqual(calls.settings, [["mcp-manager", {
		servers: { matlab: { transport: "stdio", command: "npx", args: ["-y", "m"], env: {}, cwd, enabled: true } },
	}]]);
	assert.deepEqual(view.local, [{ name: "matlab", enabled: true, tools: [{ name: "mcp__matlab__m", enabled: true }] }], "the local copy keeps its mount and its tools");
	assert.deepEqual(view.global.find((server) => server.name === "matlab"), { name: "matlab", managed: true, enabled: true, tools: [] }, "the global copy is listed too");
	assert.deepEqual(await readState(path), { workspaces: {} }, "nothing is switched off");
});

test("mountProjectMcp starts every server before waiting for any to connect", async () => {
	const cwd = projectWithServers({ a: { command: "npx" }, b: { command: "npx" } });
	const started = [];
	const gates = [];
	const agent = {
		id: "agent-1",
		session: { header: { cwd } },
		ctx: {
			plugin(_plugin, config) {
				started.push(config.serverName);
				return new Promise((resolve) => gates.push(resolve));
			},
		},
	};
	const mounting = mountProjectMcp(fakeContext(), agent);
	await waitFor(() => started.length === 2);
	for (const gate of gates) gate({ dispose() {} });
	assert.equal(await mounting, 2);
});

test("apply disposes the mounts it added when the row unloads", async () => {
	const cwd = projectWithServers({ fs: { command: "npx" } });
	const listeners = new Map();
	const disposed = [];
	let cleanup;
	const agent = {
		id: "agent-1",
		session: { header: { cwd } },
		ctx: {
			plugin(_plugin, config) {
				return Promise.resolve({ dispose() { disposed.push(config.serverName); } });
			},
		},
	};
	const ctx = {
		...fakeContext(),
		agents: { list: () => [agent] },
		on(event, listener) { listeners.set(event, listener); },
		effect(callback) { cleanup = callback(); return () => {}; },
	};
	apply(ctx);
	await listeners.get("agent/created")({ agent });
	assert.deepEqual(disposed, []);
	cleanup();
	assert.deepEqual(disposed, ["fs"], "unloading the row disposes the server it mounted");
});

test("promote refuses a server that already exists globally", async () => {
	const cwd = dialogProject({ matlab: { command: "npx" } });
	const { ctx, calls } = workspaceHost(cwd, { managerList: () => [{ name: "matlab" }] });
	const path = join(mkdtempSync(join(tmpdir(), "project-mcp-state-")), "state.json");
	await assert.rejects(() => depsFor(ctx, { path }).promote("s1", "matlab"), /already a global MCP server/u);
	assert.deepEqual(calls.settings, []);
});

test("the dialog keeps a server that is still mounted after its entry was removed", async () => {
	const cwd = dialogProject({ fs: { command: "npx" } });
	const { ctx, agents } = workspaceHost(cwd, { agentTools: ["mcp__fs__read"], globalTools: [] });
	await mountProjectMcp(ctx, agents[0]);
	writeFileSync(join(cwd, ".mcp.json"), JSON.stringify({ mcpServers: {} }));
	const view = await depsFor(ctx, { path: join(mkdtempSync(join(tmpdir(), "project-mcp-state-")), "state.json") }).status("s1");
	assert.deepEqual(view.local.map((server) => server.name), ["fs"]);
	assert.equal(view.local[0].enabled, true);
	assert.deepEqual(view.local[0].tools, [{ name: "mcp__fs__read", enabled: true }]);
});
