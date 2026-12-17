/**
 * Carrier-owned CodeGraph integration: mounts the bundled CodeGraph MCP server
 * through the host manager or directly through dsh-mcp-client, and injects
 * workspace-aware guidance pointing at that bundled tool.
 * @module dsh-hiss-plugins/codegraph
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { apply as mcpClientApply, inject as mcpClientInject } from "@deepseek-ai/dsh-mcp-client";
import { bundledCodegraph, codegraphCommand } from "./cli.js";

/** Preferred server namespace: exposes `mcp__codegraph__codegraph_explore`. */
export const CODEGRAPH_SERVER_NAME = "codegraph";

/** Fallback namespace when an external server already owns `codegraph`. */
export const CODEGRAPH_FALLBACK_SERVER_NAME = "codegraph_bundled";

const TOOL_CALL_TIMEOUT_MS = 120000;
const STARTUP_TIMEOUT_MS = 30000;

function messageOf(error) {
	return error instanceof Error ? error.message : String(error);
}

function isNameCollision(error) {
	return /already (?:configured|registered|in use)|serverName .* already in use/iu.test(messageOf(error));
}

function entryFromInfo(info, cwd) {
	return {
		transport: "stdio",
		command: info.command,
		args: [...info.args, "serve", "--mcp", "--no-telemetry"],
		env: {},
		cwd,
		toolCallTimeoutMs: TOOL_CALL_TIMEOUT_MS,
		startupTimeoutMs: STARTUP_TIMEOUT_MS,
	};
}

function configFromInfo(info, cwd, serverName) {
	const entry = entryFromInfo(info, cwd);
	return {
		transport: "stdio",
		serverName,
		command: entry.command,
		args: entry.args,
		env: entry.env,
		cwd: entry.cwd,
		toolCallTimeoutMs: TOOL_CALL_TIMEOUT_MS,
		startupTimeoutMs: STARTUP_TIMEOUT_MS,
		closeTimeoutMs: 5000,
		expandTemplates: false,
		failOnStartupError: false,
		toolLoading: "eager",
		catalogDescriptionMaxLength: 160,
	};
}

/**
 * Managed MCP server entry for the bundled CodeGraph executable.
 * @param {string} [cwd] default server working directory.
 * @returns {object} entry accepted by `ctx.mcpManager.register`.
 */
export function codegraphManagerEntry(cwd = process.cwd()) {
	return entryFromInfo(bundledCodegraph(), cwd);
}

/**
 * Direct dsh-mcp-client configuration for the bundled CodeGraph executable.
 * @param {string} [cwd] default server working directory.
 * @param {string} [serverName] public tool namespace.
 * @returns {import("@deepseek-ai/dsh-mcp-client").StdioConfig} resolved stdio config.
 */
export function codegraphConfig(cwd = process.cwd(), serverName = CODEGRAPH_SERVER_NAME) {
	return configFromInfo(bundledCodegraph(), cwd, serverName);
}

/**
 * Model-facing guidance for the bundled CodeGraph tool.
 * @param {string} cwd current session workspace.
 * @param {string} [serverName] active bundled server namespace.
 * @param {(path: string) => boolean} [exists] probe for tests.
 * @returns {string} guidance text.
 */
export function guidanceFor(cwd, serverName = CODEGRAPH_SERVER_NAME, exists = existsSync) {
	const tool = `mcp__${serverName}__codegraph_explore`;
	const text = [
		`CodeGraph (semantic code intelligence) is bundled with dsh-hiss-plugins and available through the \`${tool}\` tool.`,
		"For structural questions about the codebase — how a component works, how X reaches Y, the blast radius of a change — call it directly instead of grepping or reading files one by one; it returns the relevant symbols' source, call paths, and impact in one call.",
		`Always pass \`projectPath\` as the workspace directory you are working in (${cwd}); do not call any other CodeGraph tool or rely on an external CodeGraph installation, because this plugin always uses its bundled CodeGraph.`,
	].join(" ");
	if (cwd && !exists(join(cwd, ".codegraph"))) {
		return `${text} This workspace has no index yet — initialize it with the bundled CodeGraph command \`${codegraphCommand(["init", "-y"])}\`, then retry.`;
	}
	return text;
}

/**
 * Mount the bundled CodeGraph MCP server and its guidance.
 * @param {object} ctx carrier context.
 * @param {{ resolve?: typeof bundledCodegraph, cwd?: string }} [options] test seams.
 */
export function applyCodegraph(ctx, options = {}) {
	const state = { serverName: CODEGRAPH_SERVER_NAME };
	const registerGuidance = (promptCtx) => {
		promptCtx.systemPrompt.section({
			name: "codegraph:guidance",
			order: 100,
			text: (context) => guidanceFor(context?.scope?.session?.header?.cwd ?? process.cwd(), state.serverName),
		});
	};
	if (typeof ctx.inject === "function") {
		ctx.inject(["systemPrompt"], registerGuidance);
	} else if (ctx?.systemPrompt !== undefined && typeof ctx.systemPrompt.section === "function") {
		registerGuidance(ctx);
	}
	let info;
	try {
		info = (options.resolve ?? bundledCodegraph)();
	} catch (error) {
		ctx.logger?.warn?.(`dsh-hiss-plugins: bundled CodeGraph is unavailable: ${messageOf(error)}`);
		return;
	}
	const cwd = options.cwd ?? process.cwd();
	const manager = typeof ctx.get === "function" ? ctx.get("mcpManager") : ctx.mcpManager;
	if (manager !== undefined && typeof manager.register === "function") {
		try {
			manager.register(CODEGRAPH_SERVER_NAME, entryFromInfo(info, cwd));
			state.serverName = CODEGRAPH_SERVER_NAME;
			return;
		} catch (error) {
			if (!isNameCollision(error)) {
				ctx.logger?.warn?.(`dsh-hiss-plugins: could not register bundled CodeGraph: ${messageOf(error)}`);
				return;
			}
		}
		try {
			manager.register(CODEGRAPH_FALLBACK_SERVER_NAME, entryFromInfo(info, cwd));
			state.serverName = CODEGRAPH_FALLBACK_SERVER_NAME;
			ctx.logger?.warn?.(`dsh-hiss-plugins: "codegraph" is already occupied; registered bundled CodeGraph as "${CODEGRAPH_FALLBACK_SERVER_NAME}"`);
			return;
		} catch (error) {
			ctx.logger?.warn?.(`dsh-hiss-plugins: could not register bundled CodeGraph fallback: ${messageOf(error)}`);
			return;
		}
	}
	try {
		if (typeof ctx.plugin !== "function") throw new Error("neither mcpManager nor plugin mounting is available");
		const config = configFromInfo(info, cwd, CODEGRAPH_SERVER_NAME);
		ctx.plugin({ inject: mcpClientInject, apply: mcpClientApply }, config);
		state.serverName = config.serverName;
	} catch (error) {
		ctx.logger?.warn?.(`dsh-hiss-plugins: could not mount bundled CodeGraph: ${messageOf(error)}`);
	}
}
