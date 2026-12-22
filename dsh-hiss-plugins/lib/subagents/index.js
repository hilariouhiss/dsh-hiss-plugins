import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { normalizeSubagents, readSettingsSync, settingsPath } from "../setup/settings.js";

/**
 * Plugin-owned specialist Subagents. Configured profiles are advertised to the
 * model through a system-prompt section, and the live `subagents` service
 * applies a selected profile's model, prompt, and tool availability at start.
 *
 * The wrappers live on the live service and are restored when the carrier row
 * unloads or the service is replaced.
 *
 * @module dsh-hiss-plugins/subagents
 */

/** The system-prompt section that lists configured Subagents for the model. */
export const SUBAGENT_CATALOG_SECTION = "hiss-subagents:catalog";

/** Read-only analysis and lookup tools allowed by every restricted preset. */
const READ_TOOLS = new Set([
	"read", "read_image", "grep", "glob", "skill", "cordis_inspect",
	"list_agents", "wait_agent", "list_subagent_models", "get_goal",
	"job_list", "job_output", "terminal_list", "terminal_read",
	"user_terminal_list", "user_terminal_read", "mcp__codegraph__codegraph_explore",
]);
/** File-changing tools. */
const WRITE_TOOLS = new Set([
	"write", "edit", "apply_patch", "present", "enter_worktree", "exit_worktree",
	"create_goal", "update_goal", "todo_write",
]);
/** Command, terminal, job, desktop, and plugin-management tools. */
const EXEC_TOOLS = new Set([
	"bash", "pwsh", "terminal_open", "terminal_send", "terminal_signal", "terminal_close",
	"job_kill", "cua_run_code", "plugin_manager",
	"schedule_create", "schedule_edit", "schedule_list", "schedule_view",
]);
/** Web access tools. */
const WEB_TOOLS = new Set(["web_search", "web_fetch"]);
/** Delegation and other tools excluded from every restricted preset. */
const OTHER_TOOLS = new Set(["subagent", "subagent_fork", "workflow", "send_message", "ask_user_question"]);
const KNOWN_TOOLS = new Set([...READ_TOOLS, ...WRITE_TOOLS, ...EXEC_TOOLS, ...WEB_TOOLS, ...OTHER_TOOLS]);

/**
 * Whether a tool is available under one quick access preset.
 * @param {string} preset - the profile's tools preset.
 * @param {string} name - model-facing tool name.
 * @returns {boolean} whether the tool is allowed.
 */
export function toolAllowedByPreset(preset, name) {
	if (preset === "all") return true;
	const read = READ_TOOLS.has(name);
	const write = WRITE_TOOLS.has(name);
	const exec = EXEC_TOOLS.has(name);
	const web = WEB_TOOLS.has(name);
	if (preset === "read-only") return read;
	if (preset === "read-only-web") return read || web;
	if (preset === "read-write") return read || write || exec;
	if (preset === "read-write-web") return read || write || exec || web;
	return true;
}

/**
 * Build the deny list for a restricted profile from the tools currently known
 * plus the shipped built-in tool names. Unknown/MCP tools default to denied.
 * @param {string} preset - the profile's tools preset.
 * @param {Iterable<string>} [names] - tool names currently visible to the child or profile.
 * @returns {string[]} model-facing tool names to deny; empty for unrestricted profiles.
 */
export function deniedToolsForAccess(preset, names = []) {
	if (preset === "all") return [];
	const all = new Set([...KNOWN_TOOLS, ...names]);
	all.delete("run_code");
	return [...all].filter((name) => !toolAllowedByPreset(preset, name));
}

/**
 * Whether an error is the runtime's duplicate sibling-name rejection.
 * @param {unknown} error - a thrown startActivation failure.
 * @returns {boolean} whether a new candidate name may be retried.
 */
function isDuplicateName(error) {
	return typeof error === "object" && error !== null && error.code === "DUPLICATE_AGENT_NAME";
}

/**
 * Build the model-facing catalog of configured Subagent names and descriptions.
 * @param {unknown} settings - the normalized settings document.
 * @returns {string} the prompt section text, or the empty string when none are configured.
 */
export function subagentCatalogText(settings) {
	const profiles = normalizeSubagents(settings?.subagents);
	if (profiles.length === 0) return "";
	return [
		"Configured specialist Subagents are available through the native `subagent` tool. Pass the exact name as the tool's `name` argument to use one; its configured model and instructions apply automatically. Omit `name` or use another name for a generic Subagent. The configured Subagents are:",
		"",
		...profiles.map((profile) => `- \`${profile.name}\`: ${profile.description}`),
	].join("\n");
}

/**
 * Start one activation with a selected profile's prompt, model, and unique name.
 * @param {object} runtime - the live subagents service.
 * @param {Function} original - the service's startActivation method before this wrapper.
 * @param {object} spec - the original activation request.
 * @param {string} path - the plugin settings document.
 * @param {object} [hooks] - restriction tracking supplied by the carrier wrapper.
 * @returns {Promise<object>} the runtime's activation.
 */
export async function startWithDefaults(runtime, original, spec, path, hooks = {}) {
	const settings = readSettingsSync(path);
	const profile = settings.subagents.find((candidate) => candidate.name === spec?.name);
	if (profile === undefined) return original.call(runtime, spec);
	let provider;
	try {
		provider = runtime.getProvider?.(spec.provider);
	} catch {
		provider = undefined;
	}
	let next = spec;
	if (profile.prompt !== "" && Array.isArray(spec.prompt)) {
		next = { ...next, prompt: [{ type: "text", text: profile.prompt }, ...spec.prompt] };
	}
	if (profile.model !== null && provider?.capabilities?.agentOptions !== false) {
		next = {
			...next,
			agentOptions: {
				...(spec.agentOptions ?? {}),
				provider: profile.model.provider,
				model: profile.model.model,
				reasoningEffort: undefined,
			},
		};
	}
	const restricted = profile.tools !== "all";
	const local = provider?.continuable === true;
	const cataloged = spec.delivery === "parent" || local;
	let ordinal = 1;
	let candidate = profile.name;
	for (;;) {
		let attempt = ordinal === 1 ? next : { ...next, name: candidate };
		let childId;
		if (restricted && local) {
			childId = spec.childId ?? randomUUID();
			attempt = { ...attempt, childId };
			hooks.begin?.(childId, profile);
		}
		try {
			const started = await original.call(runtime, attempt);
			if (restricted) hooks.started?.(childId ?? started?.childId, profile);
			return started;
		} catch (error) {
			if (childId !== undefined) hooks.cancel?.(childId);
			if (!cataloged || !isDuplicateName(error) || ordinal >= 999) throw error;
			ordinal += 1;
			const suffix = `-${ordinal}`;
			candidate = `${profile.name.slice(0, 32 - suffix.length).replace(/-+$/u, "")}${suffix}`;
		}
	}
}

/**
 * Register the configured-Subagent catalog in the system prompt.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context.
 * @param {string} path - the plugin settings document.
 */
function applySubagentCatalogPrompt(ctx, path) {
	if (typeof ctx.inject !== "function") return;
	ctx.inject(["systemPrompt"], (promptCtx) => {
		const service = promptCtx.systemPrompt;
		if (service === undefined || typeof service.section !== "function") return;
		const register = () => service.section({
			name: SUBAGENT_CATALOG_SECTION,
			order: 9,
			interpolate: false,
			replacement: "The configured Subagents have changed.",
			retirement: "The configured Subagents are no longer available.",
			text: () => subagentCatalogText(readSettingsSync(path)),
		});
		if (typeof promptCtx.effect === "function") {
			promptCtx.effect(() => {
				const dispose = register();
				return () => dispose?.();
			}, "hiss-plugins.subagent-catalog");
		} else {
			register();
		}
	});
}

/**
 * Wrap the profile's subagents service and advertise its configured profiles.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context.
 * @param {object} [options] - test seams.
 * @param {string} [options.settingsPath] - the settings document to read.
 */
export function applySubagentDefaults(ctx, options = {}) {
	const path = options.settingsPath ?? settingsPath(homedir());
	applySubagentCatalogPrompt(ctx, path);
	const pending = new Map();
	const active = new Map();
	const applyRestriction = (agent, entry) => {
		if (agent === undefined || active.has(agent)) return;
		active.set(agent, entry);
		let dispose;
		try {
			const names = new Set();
			const agentTools = agent.ctx?.tools;
			if (agentTools !== undefined && typeof agentTools.getAll === "function") {
				for (const tool of agentTools.getAll(agent) ?? []) names.add(tool.name);
			}
			let rootTools;
			try {
				rootTools = typeof ctx.get === "function" ? ctx.get("tools") : ctx.tools;
			} catch {
				rootTools = undefined;
			}
			if (rootTools !== undefined && typeof rootTools.getAll === "function") {
				for (const tool of rootTools.getAll() ?? []) names.add(tool.name);
			}
			const deny = deniedToolsForAccess(entry.tools, names);
			if (deny.length > 0 && agentTools !== undefined && typeof agentTools.restrict === "function") {
				dispose = agentTools.restrict({ deny });
			}
		} catch (error) {
			ctx.logger?.warn?.(`dsh-hiss-plugins: could not restrict tools for Subagent "${entry.profile}": ${error instanceof Error ? error.message : String(error)}`);
		}
		active.set(agent, { ...entry, dispose });
	};
	if (typeof ctx.on === "function") {
		ctx.on("agent/created", ({ agent }) => {
			const entry = pending.get(agent.id);
			if (entry === undefined) return;
			pending.delete(agent.id);
			applyRestriction(agent, entry);
		}, { global: true });
		ctx.on("agent/disposed", ({ agent }) => {
			const entry = active.get(agent);
			if (entry === undefined) return;
			active.delete(agent);
			entry.dispose?.();
		}, { global: true });
	}
	if (typeof ctx.inject === "function") {
		ctx.inject(["tools"], (toolsCtx) => {
			const service = toolsCtx.tools;
			if (service === undefined || typeof service.guard !== "function") return;
			const guard = (execution) => {
				const entry = active.get(execution.agent);
				if (entry === undefined || toolAllowedByPreset(entry.tools, execution.name)) return undefined;
				return {
					reason: `Subagent "${entry.profile}" is restricted to ${entry.tools} tool access and cannot use "${execution.name}".`,
					info: { name: "SubagentToolAccessError", code: "SUBAGENT_TOOL_UNAVAILABLE" },
				};
			};
			if (typeof toolsCtx.effect === "function") toolsCtx.effect(() => service.guard(guard), "hiss-plugins.subagent-tool-guard");
			else service.guard(guard);
		});
	}
	if (typeof ctx.effect === "function") {
		ctx.effect(() => () => {
			pending.clear();
			for (const entry of active.values()) entry.dispose?.();
			active.clear();
		}, "hiss-plugins.subagent-tool-masks");
	}
	if (typeof ctx.inject !== "function") return;
	const hooks = {
		begin(childId, profile) {
			pending.set(childId, { tools: profile.tools, profile: profile.name });
		},
		cancel(childId) {
			pending.delete(childId);
		},
		started(childId, profile) {
			if (childId === undefined || profile.tools === "all") return;
			let agent;
			try {
				const agents = typeof ctx.get === "function" ? ctx.get("agents") : ctx.agents;
				agent = agents?.get?.(childId);
			} catch {
				agent = undefined;
			}
			if (agent !== undefined) applyRestriction(agent, { tools: profile.tools, profile: profile.name });
		},
	};
	ctx.inject(["subagents"], (subCtx) => {
		const runtime = subCtx.subagents;
		if (runtime === undefined || typeof runtime.startActivation !== "function") return;
		const original = runtime.startActivation;
		const own = Object.getOwnPropertyDescriptor(runtime, "startActivation");
		const wrapped = function startActivationWithDefaults(spec) {
			return startWithDefaults(runtime, original, spec, path, hooks);
		};
		const restore = () => {
			if (runtime.startActivation !== wrapped) return;
			if (own === undefined) delete runtime.startActivation;
			else Object.defineProperty(runtime, "startActivation", own);
		};
		const install = () => {
			runtime.startActivation = wrapped;
			return restore;
		};
		if (typeof subCtx.effect === "function") subCtx.effect(install, "hiss-plugins.subagent-defaults");
		else install();
	});
}
