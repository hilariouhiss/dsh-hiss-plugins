import * as McpClient from "@deepseek-ai/dsh-mcp-client";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { dispatch, messageOf } from "./actions.js";
import { entryFromInput, findConfigPath, isRecord, loadServers, managerEntry, readConfig, validateEntry, writeConfig } from "./config.js";
import { normalizeState, readState, statePath, withServer, withTool, writeState } from "./state.js";
import { countTools, renderStatus } from "./status.js";
import { buildView, denyFor } from "./view.js";

export const name = "project-mcp";
export const inject = ["agents"];

/** The dialog route: same-origin POST from the browser half, one JSON answer. */
const DIALOG_PATH = "/hiss-mcp/action";
/** A dialog request larger than this is not a switch or a server entry. */
const BODY_LIMIT = 64 * 1024;

/**
 * Per-agent bookkeeping: the fibers this row mounted and the restriction in force.
 * A restriction is per agent scope, so toggling one tool means re-applying the
 * whole deny set for that agent, never a global switch.
 *
 * The record lives on the agent object under a global symbol: mounts survive a
 * row reload (they belong to the agent scope, not this fiber), so a module-level
 * Map would forget their unmount handles on every reload and remount duplicates.
 */
const RECORDS = Symbol.for("dsh-hiss-plugins.project-mcp.records");

/** One agent's mounted servers, remembered deny set, and live restriction disposer. */
function recordFor(agent) {
	if (agent[RECORDS] === undefined) agent[RECORDS] = { servers: new Map(), deny: new Set(), lift: undefined };
	return agent[RECORDS];
}

/** The session directory an agent reads its project from. */
function cwdOf(agent) {
	const cwd = agent?.session?.header?.cwd;
	return typeof cwd === "string" && cwd !== "" ? cwd : undefined;
}

/** The servers one agent currently carries, without creating a record. */
function mountedServerNames(agent) {
	return [...(agent?.[RECORDS]?.servers.keys() ?? [])];
}

/** A host service when this profile has one, without requiring it. */
function serviceOf(ctx, key) {
	return typeof ctx.get === "function" ? ctx.get(key) : ctx[key];
}

/** The switches one workspace remembers. */
function switchesOf(state, cwd) {
	const entry = normalizeState(state).workspaces[resolve(cwd)];
	return { disabledTools: entry?.disabledTools ?? [], disabledServers: entry?.disabledServers ?? [] };
}

/** The public tool names a scope sees, or the global view when no scope is given. */
function toolNamesOf(ctx, scope) {
	return ctx.tools.getAll(scope).map((tool) => tool.name);
}

/**
 * Hide the tools this workspace switched off from one agent.
 *
 * `tools.restrict` only reaches global registrations, refuses unknown names, and
 * applies to one agent scope, so the deny set is filtered against what actually
 * exists and re-applied after the tool list changes. The deny set is recorded
 * before the call: `restrict` emits `tools/change`, and the re-entrant pass must
 * see an unchanged set and stop.
 *
 * @param {object} ctx - host context, for logging and the global tool view.
 * @param {object} agent - the live agent whose scope hides the tools.
 * @param {object} state - the switch state to apply.
 * @returns {void}
 */
function applyRestriction(ctx, agent, state) {
	const cwd = cwdOf(agent);
	if (cwd === undefined || agent?.ctx?.tools === undefined) return;
	const deny = denyFor(switchesOf(state, cwd).disabledTools, toolNamesOf(ctx, undefined));
	const record = recordFor(agent);
	const same = deny.length === record.deny.size && deny.every((tool) => record.deny.has(tool));
	if (same) return;
	let lift = () => {};
	if (deny.length > 0) {
		try {
			// The new restriction is applied before the old one is lifted, so a
			// refusal leaves the previous deny set in force instead of none.
			lift = agent.ctx.tools.restrict({ deny });
		} catch (error) {
			ctx.logger.warn(`project-mcp: could not hide ${deny.join(", ")} for ${String(agent.id)}: ${messageOf(error)}`);
			return;
		}
	}
	record.lift?.();
	record.lift = deny.length === 0 ? undefined : lift;
	record.deny = new Set(deny);
}

/** Mount one declared server into an agent scope and remember how to unmount it. */
async function mountServer(ctx, agent, spec) {
	let config;
	try {
		// The bridge's own schema is the gate: it decides what a server may
		// ask the host process to do, and it rejects a name that would make
		// an unusable tool namespace.
		config = McpClient.Config(spec);
	} catch (error) {
		ctx.logger.warn(`project-mcp: "${spec.serverName}" is not a usable MCP server: ${messageOf(error)}`);
		return false;
	}
	try {
		const fiber = await agent.ctx.plugin(McpClient, config);
		recordFor(agent).servers.set(spec.serverName, fiber);
		return true;
	} catch (error) {
		ctx.logger.warn(`project-mcp: "${spec.serverName}" failed to start: ${messageOf(error)}`);
		return false;
	}
}

/**
 * Mount every server declared by the session project's `.mcp.json` into one
 * agent's own scope. `agent.ctx` is the agent's scoped context, so the mount
 * lives and dies with the agent: two sessions in different projects never
 * collide on a server name, and a subagent created under this agent inherits
 * the same tools without mounting anything itself.
 *
 * Every failure is reported and skipped. `.mcp.json` is untrusted project
 * content, and a bad entry must cost its own server at most — never the
 * session, which is why nothing here rejects.
 *
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context, for logging.
 * @param {{ session?: { header?: { cwd?: string } }, ctx?: unknown }} agent - the live agent.
 * @param {object} [state] - the switch state; a switched-off server is not mounted.
 * @returns {Promise<number>} how many servers were mounted.
 */
export async function mountProjectMcp(ctx, agent, state) {
	const cwd = cwdOf(agent);
	if (cwd === undefined) return 0;
	const configPath = await findConfigPath(cwd);
	if (configPath === undefined) return 0;

	let loaded;
	try {
		loaded = await loadServers(configPath);
	} catch (error) {
		ctx.logger.warn(`project-mcp: ${messageOf(error)}`);
		return 0;
	}
	for (const { serverName, reason } of loaded.skipped) {
		ctx.logger.warn(`project-mcp: ${configPath}: "${serverName}" was skipped: ${reason}`);
	}

	const disabled = state === undefined ? [] : switchesOf(state, cwd).disabledServers;
	// A reload reaches agents that already carry these mounts; mounting again
	// would collide on the tool names inside the same agent scope. Start the
	// rest together so one slow server does not serialize the whole session.
	const pending = loaded.servers.filter(
		({ serverName }) => !disabled.includes(serverName) && !recordFor(agent).servers.has(serverName),
	);
	const results = await Promise.all(pending.map(({ spec }) => mountServer(ctx, agent, spec)));
	return results.filter(Boolean).length;
}

/**
 * Register the `/mcp` command beside the mount wiring.
 *
 * Mounting does not need `commands` or `tools`, so the command is registered
 * through `ctx.inject`: a host missing either service loses the status command,
 * never the mount. Both are optional host services from this row's point of view.
 *
 * @param {import("@deepseek-ai/cordis").Context} ctx - the host context.
 */
function registerStatusCommand(ctx) {
	ctx.inject(["commands", "tools"], (commandCtx) => {
		commandCtx.commands.register({
			name: "mcp",
			description: "Show this project's MCP servers and their status",
			handler: (invocation) => runMcp(commandCtx, invocation),
		});
	});
}

/**
 * Report the session project's MCP servers and which of them are live.
 *
 * Liveness comes from the agent's own tool registry, not from the mount attempt:
 * the bridge registers a server's tools only after a successful connect and tool
 * sync, and removes them when the reconnect budget runs out. A declared server
 * with no tools is therefore not connected (or genuinely exposes none); the host
 * log has the reason.
 *
 * @param {object} ctx - host context carrying `tools`.
 * @param {object} invocation - the command invocation.
 * @returns {Promise<{ kind: "success" | "error", text: string }>} the command result.
 */
async function runMcp(ctx, invocation) {
	if (invocation.rawInput.trim() !== "") return { kind: "error", text: "Usage: /mcp (no arguments)" };
	const cwd = invocation.agent?.session?.header?.cwd;
	if (typeof cwd !== "string" || cwd === "") {
		return { kind: "error", text: "No session working directory; no project MCP servers are mounted." };
	}
	const toolNames = toolNamesOf(ctx, invocation.agent);
	const configPath = await findConfigPath(cwd);
	if (configPath === undefined) {
		return { kind: "success", text: renderStatus({ cwd, otherTools: countTools(toolNames, []).other }) };
	}
	let loaded;
	try {
		loaded = await loadServers(configPath);
	} catch (error) {
		return { kind: "error", text: messageOf(error) };
	}
	const accepted = [];
	const invalid = [];
	for (const { serverName, spec } of loaded.servers) {
		try {
			// Re-judge the entry with the same schema the mount used, so the report
			// never claims a server is fine when the bridge would have refused it.
			McpClient.Config(spec);
			accepted.push(serverName);
		} catch (error) {
			invalid.push({ serverName, reason: messageOf(error) });
		}
	}
	const { tools, other } = countTools(toolNames, accepted);
	return {
		kind: "success",
		text: renderStatus({
			cwd,
			configPath,
			servers: accepted.map((serverName) => ({ serverName, tools: tools.get(serverName) })),
			invalid,
			skipped: loaded.skipped,
			otherTools: other,
		}),
	};
}
/**
 * The servers configured outside this workspace, so the dialog can list one that
 * currently exposes no tools and offer its master switch. The manager is optional:
 * a profile without it falls back to whatever the tool names reveal.
 *
 * A name still declared by the workspace is not filtered out: a server registered
 * globally while its local copy is switched off must appear in the global column,
 * which is the whole point of "register globally".
 *
 * @param {object} ctx - host context.
 * @returns {{ name: string, managed: boolean, enabled: boolean }[]} the manager's servers.
 */
function globalServersOf(ctx) {
	const manager = serviceOf(ctx, "mcpManager");
	if (manager === undefined || typeof manager.list !== "function") return [];
	return manager.list()
		.filter((entry) => typeof entry?.name === "string")
		.map((entry) => ({ name: entry.name, managed: true, enabled: entry.status?.state !== "disabled" }));
}

/**
 * Wait for the manager to report a server the settings just wrote, so the dialog
 * shows it where it now lives instead of one beat late.
 * @param {object} ctx - host context.
 * @param {string} serverName - the server that was just configured.
 * @returns {Promise<void>} settles after the manager reports it, or after ~2s.
 */
async function settleManager(ctx, serverName) {
	const manager = serviceOf(ctx, "mcpManager");
	if (manager === undefined || typeof manager.list !== "function") return;
	for (let attempt = 0; attempt < 40; attempt += 1) {
		if (manager.list().some((entry) => entry?.name === serverName)) return;
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
}

/** The two-section view for one agent.
 * @param {object} ctx - host context.
 * @param {object} agent - the live agent.
 * @param {string} cwd - the session workspace directory.
 * @param {object} state - the switch state.
 * @returns {Promise<object>} the dialog view.
 */
async function viewOf(ctx, agent, cwd, state) {
	const { disabledTools, disabledServers } = switchesOf(state, cwd);
	const configPath = await findConfigPath(cwd);
	let workspaceServers = [];
	let workspaceError;
	if (configPath !== undefined) {
		try {
			const loaded = await loadServers(configPath);
			workspaceServers = loaded.servers.map((entry) => entry.serverName);
		} catch (error) {
			// A broken project file must not blank the whole dialog: the global
			// section and the add form do not depend on it.
			workspaceServers = [];
			workspaceError = messageOf(error);
		}
	}
	return {
		...buildView({
			cwd,
			toolNames: toolNamesOf(ctx, agent),
			globalServers: globalServersOf(ctx),
			workspaceServers: [...new Set([...workspaceServers, ...mountedServerNames(agent)])],
			disabledTools,
			disabledServers,
		}),
		...(workspaceError === undefined ? {} : { workspaceError }),
	};
}

/** The declared servers of one document, refusing an array-shaped `mcpServers`. */
function declaredServers(parsed) {
	return isRecord(parsed.mcpServers) ? parsed.mcpServers : {};
}

/**
 * Serialize every read-modify-write the dialog performs. Two windows toggling at
 * once would otherwise read the same state and let the later write win.
 */
let mutationTail = Promise.resolve();

/**
 * Run one mutation after the previous one settled.
 * @param {() => Promise<object>} change - the read-modify-write.
 * @returns {Promise<object>} what the mutation produced.
 */
function mutate(change) {
	const next = mutationTail.then(change);
	mutationTail = next.then(() => {}, () => {});
	return next;
}

/** Every live agent reading one workspace. */
function agentsInWorkspace(ctx, cwd) {
	return ctx.agents.list().filter((agent) => cwdOf(agent) === cwd);
}

/** Unmount one remembered server for one agent. */
async function unmountServer(agent, serverName) {
	const record = recordFor(agent);
	const fiber = record.servers.get(serverName);
	if (fiber === undefined) return;
	record.servers.delete(serverName);
	await fiber?.dispose?.();
}

/** Mount one declared server by name, or report that the project no longer declares it. */
async function mountNamed(ctx, agent, cwd, serverName) {
	if (recordFor(agent).servers.has(serverName)) return;
	const configPath = await findConfigPath(cwd);
	if (configPath === undefined) throw new Error(`no .mcp.json for ${cwd}`);
	const loaded = await loadServers(configPath);
	const found = loaded.servers.find((entry) => entry.serverName === serverName);
	if (found === undefined) throw new Error(`"${serverName}" is not declared in ${configPath}`);
	await mountServer(ctx, agent, found.spec);
}

/**
 * The host operations the dialog dispatcher calls, bound to the live host.
 * @param {object} ctx - host context.
 * @param {{ path?: string }} [options] - the state file, defaulting to the harness home (tests pass a temp path).
 * @returns {object} one method per dialog action.
 */
export function depsFor(ctx, options = {}) {
	const path = options.path ?? statePath(homedir());
	const agentOf = (sessionId) => {
		const agent = typeof ctx.agents?.get === "function" ? ctx.agents.get(sessionId) : undefined;
		if (agent === undefined) throw new Error(`no live agent for session ${String(sessionId)}`);
		const cwd = cwdOf(agent);
		if (cwd === undefined) throw new Error("the session has no working directory");
		return { agent, cwd };
	};
	const settings = () => {
		const service = serviceOf(ctx, "settings");
		if (service === undefined || typeof service.update !== "function") {
			throw new Error("this profile has no settings service; global MCP servers cannot be added here");
		}
		return service;
	};
	return {
		async status(sessionId) {
			const { agent, cwd } = agentOf(sessionId);
			return viewOf(ctx, agent, cwd, await readState(path));
		},
		async setTool(sessionId, tool, enabled) {
			const { cwd } = agentOf(sessionId);
			// Only a real MCP tool name is switchable: the dialog renders just those,
			// and a stray name here would hide an unrelated tool with no row to undo it.
			if (typeof tool !== "string" || !tool.startsWith("mcp__")) throw new Error(`"${String(tool)}" is not an MCP tool name`);
			if (!toolNamesOf(ctx, undefined).includes(tool)) throw new Error(`"${tool}" is not a tool of any connected MCP server`);
			const state = await mutate(async () => {
				const next = withTool(await readState(path), cwd, tool, enabled);
				await writeState(path, next);
				return next;
			});
			// One workspace's switch reaches every agent reading that workspace.
			for (const agent of agentsInWorkspace(ctx, cwd)) applyRestriction(ctx, agent, state);
			const { agent } = agentOf(sessionId);
			return viewOf(ctx, agent, cwd, state);
		},
		async setServer(sessionId, server, enabled) {
			const { agent, cwd } = agentOf(sessionId);
			const state = await mutate(async () => {
				const next = withServer(await readState(path), cwd, server, enabled);
				await writeState(path, next);
				return next;
			});
			for (const target of agentsInWorkspace(ctx, cwd)) {
				if (enabled) await mountNamed(ctx, target, cwd, server);
				else await unmountServer(target, server);
			}
			return viewOf(ctx, agent, cwd, state);
		},
		async setGlobalServer(sessionId, server, enabled) {
			const { agent, cwd } = agentOf(sessionId);
			if (!globalServersOf(ctx).some((entry) => entry.name === server)) {
				throw new Error(`"${server}" is not a server this profile manages globally`);
			}
			await settings().update("mcp-manager", { servers: { [server]: { enabled } } });
			await settleManager(ctx, server);
			return viewOf(ctx, agent, cwd, await readState(path));
		},
		async add(sessionId, input) {
			const { agent, cwd } = agentOf(sessionId);
			const serverName = String(input.name ?? "").trim();
			const entry = entryFromInput(input);
			validateEntry(serverName, entry, cwd);
			if (input.scope === "global") {
				if (globalServersOf(ctx).some((server) => server.name === serverName)) throw new Error(`"${serverName}" is already a global MCP server`);
				await settings().update("mcp-manager", { servers: { [serverName]: managerEntry(entry, cwd) } });
				await settleManager(ctx, serverName);
			} else {
				const configPath = (await findConfigPath(cwd)) ?? join(resolve(cwd), ".mcp.json");
				await mutate(async () => {
					const parsed = await readConfig(configPath);
					const declared = declaredServers(parsed);
					if (Object.hasOwn(declared, serverName)) throw new Error(`"${serverName}" already exists in ${configPath}`);
					await writeConfig(configPath, { ...parsed, mcpServers: { ...declared, [serverName]: entry } });
					return {};
				});
				for (const target of agentsInWorkspace(ctx, cwd)) await mountNamed(ctx, target, cwd, serverName);
			}
			return viewOf(ctx, agent, cwd, await readState(path));
		},
		async promote(sessionId, serverName) {
			const { agent, cwd } = agentOf(sessionId);
			const configPath = await findConfigPath(cwd);
			if (configPath === undefined) throw new Error(`no .mcp.json for ${cwd}`);
			const parsed = await readConfig(configPath);
			const entry = declaredServers(parsed)[serverName];
			if (entry === undefined) throw new Error(`"${serverName}" is not declared in ${configPath}`);
			if (globalServersOf(ctx).some((server) => server.name === serverName)) {
				throw new Error(`"${serverName}" is already a global MCP server`);
			}
			const projectDir = dirname(resolve(configPath));
			validateEntry(serverName, entry, projectDir);
			await settings().update("mcp-manager", { servers: { [serverName]: managerEntry(entry, projectDir) } });
			await settleManager(ctx, serverName);
			// The workspace copy stays exactly as it was: the dialog lists the server in
			// both columns, and this session keeps using the copy it already mounted.
			return viewOf(ctx, agent, cwd, await readState(path));
		},
	};
}

/** Answer one request with JSON. */
function respond(response, status, answer) {
	response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
	response.end(JSON.stringify(answer));
}

/**
 * Serve one dialog request: read the body, hand it to the dispatcher, write its answer.
 * The route is same-origin only (the host's own authorization still applies); a
 * body over the limit is refused unread.
 * @param {object} ctx - host context.
 * @param {import("node:http").IncomingMessage} request - the request.
 * @param {import("node:http").ServerResponse} response - the response.
 * @returns {Promise<void>}
 */
async function serveDialog(ctx, request, response) {
	if (request.method !== "POST") {
		respond(response, 405, { ok: false, error: { code: "method-not-allowed", message: "POST only" } });
		return;
	}
	let size = 0;
	const chunks = [];
	for await (const chunk of request) {
		size += chunk.length;
		if (size > BODY_LIMIT) {
			respond(response, 413, { ok: false, error: { code: "too-large", message: `body over ${String(BODY_LIMIT)} bytes` } });
			return;
		}
		chunks.push(chunk);
	}
	let body;
	try {
		body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
	} catch (error) {
		respond(response, 400, { ok: false, error: { code: "invalid-body", message: messageOf(error) } });
		return;
	}
	respond(response, 200, await dispatch(body, depsFor(ctx)));
}

/** Mount the dialog route when this profile has a Web server; other profiles lose only the dialog. */
function registerDialogRoute(ctx) {
	ctx.inject(["webServer"], (serverCtx) => {
		const webServer = serviceOf(serverCtx, "webServer");
		if (webServer === undefined || typeof webServer.register !== "function" || typeof serverCtx.effect !== "function") return;
		serverCtx.effect(() => webServer.register({
			kind: "exact",
			path: DIALOG_PATH,
			handler: (request, response) => serveDialog(ctx, request, response),
		}), "project-mcp.dialog");
	});
}

/**
 * Mount the project's servers for every agent whose session directory declares
 * them. The registration is awaited by the agent registry before creation
 * completes, so a session's first turn already sees its MCP tools.
 *
 * @param {import("@deepseek-ai/cordis").Context} ctx - the host context.
 */
export function apply(ctx) {
	const path = statePath(homedir());
	// Mounts and restrictions live on each agent scope; unloading this row must
	// remove them too, or disabling the feature leaves servers running and tools
	// hidden until the session ends.
	const cleanup = () => {
		for (const agent of ctx.agents.list()) {
			const record = agent[RECORDS];
			if (record === undefined) continue;
			try {
				record.lift?.();
			} catch {}
			for (const fiber of record.servers.values()) void Promise.resolve(fiber?.dispose?.()).catch(() => {});
			record.servers.clear();
			record.deny = new Set();
			record.lift = undefined;
			delete agent[RECORDS];
		}
	};
	if (typeof ctx.effect === "function") ctx.effect(() => cleanup, "project-mcp.cleanup");
	// This row injects only `agents`: reading `ctx.tools` without injecting it throws
	// in Cordis. Everything that touches the tool registry therefore runs on the
	// context the optional `tools` injection hands back.
	let toolCtx;
	const restrictAll = (state) => {
		if (toolCtx === undefined) return;
		for (const agent of ctx.agents.list()) applyRestriction(toolCtx, agent, state);
	};
	const wire = async (agent) => {
		try {
			const state = await readState(path);
			const mounted = await mountProjectMcp(ctx, agent, state);
			if (toolCtx !== undefined) applyRestriction(toolCtx, agent, state);
			if (mounted > 0) ctx.logger.info(`project-mcp: mounted ${mounted} server(s) for ${agent.id}`);
		} catch (error) {
			ctx.logger.warn(`project-mcp: mounting failed for ${String(agent?.id)}: ${messageOf(error)}`);
		}
	};
	ctx.on("agent/created", ({ agent }) => wire(agent));
	ctx.on("agent/disposed", ({ agent }) => {
		// The mounts and the restriction belong to the agent scope and die with it.
		delete agent[RECORDS];
	});
	// A server registers its tools only after it connects, so a switched-off tool
	// usually appears later than the agent: re-apply whenever the tool list moves.
	ctx.on("tools/change", () => {
		void readState(path).then(restrictAll).catch(() => {});
	});
	ctx.inject(["tools"], (injected) => {
		toolCtx = injected;
		// Agents created before the injection settled still need their restriction.
		void readState(path).then(restrictAll).catch(() => {});
		registerDialogRoute(injected);
	});
	// A reload mid-session must reach agents that are already live.
	for (const agent of ctx.agents.list()) void wire(agent);
	registerStatusCommand(ctx);
}
