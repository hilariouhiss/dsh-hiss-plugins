/**
 * The `extend` row: one host half for the three extension commands.
 *
 * `/init` and `/fix` keep the behavior they had as separate rows; `/feat` adds
 * the plan-first feature workflow. The commands do no filesystem work of their
 * own — the agent already has the reading, search, and writing tools, and the
 * prompt is the product. `/init` is registered through an optional injection
 * because it is the only command that needs the session working directory:
 * a profile without that service keeps `/fix` and `/feat`.
 *
 * @module dsh-hiss-plugins/extend
 */
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { buildInitPrompt } from "./init-prompt.js";
import { buildFixPrompt } from "./fix-prompt.js";
import { buildFeatPrompt } from "./feat-prompt.js";

export const name = "extend";
export const inject = ["commands"];

/** The command is argument-free; extra input is a usage error, not a silent no-op. */
const INIT_USAGE = "Usage: /init (no arguments)";

/**
 * Register the three extension commands.
 *
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context carrying `commands`.
 */
export function apply(ctx) {
	ctx.commands.register({
		name: "fix",
		description: "Investigate a bug's root cause and report it before fixing",
		input: { hint: "[<symptom>]" },
		handler: (invocation) => runFix(invocation),
	});
	ctx.commands.register({
		name: "feat",
		description: "Plan a feature and wait for confirmation before implementing",
		input: { hint: "[<feature>]" },
		handler: (invocation) => runFeat(invocation),
	});
	ctx.inject(["workingDirectory"], (cwdCtx) => {
		cwdCtx.commands.register({
			name: "init",
			description: "Read this project and write AGENTS.md",
			handler: (invocation) => runInit(cwdCtx, invocation),
		});
	});
}

/**
 * Execute one `/init` invocation.
 *
 * @param {object} ctx - the context carrying `workingDirectory`.
 * @param {object} invocation - the command invocation.
 * @returns {Promise<{ kind: "success" | "error", text: string }>} the command result.
 */
async function runInit(ctx, invocation) {
	if (invocation.rawInput.trim().length > 0) return { kind: "error", text: INIT_USAGE };
	const cwd = await resolveCwd(ctx, invocation);
	invocation.agent.followup(createUserMessage({
		content: [{ type: "text", text: buildInitPrompt(cwd) }],
		// A non-user source keeps the long instruction out of the user's chat
		// bubble; Chat renders it as a collapsed context/turn-trigger row instead.
		source: { kind: "init", form: "notice", summary: "Generate or update AGENTS.md" },
	}));
	return { kind: "success", text: "Reading this project and writing AGENTS.md." };
}

/**
 * Name the session directory in the prompt, best effort.
 *
 * A failed lookup is not a reason to refuse: the agent's own tools still resolve
 * relative paths against the session cwd, so the prompt simply omits the absolute
 * path and lets the agent find the project root itself.
 *
 * @param {object} ctx - the context carrying `workingDirectory`.
 * @param {object} invocation - the command invocation.
 * @returns {Promise<string | undefined>} the session working directory, when known.
 */
async function resolveCwd(ctx, invocation) {
	try {
		return await ctx.workingDirectory.ensure(invocation.agent, invocation.signal);
	} catch (error) {
		// A cancellation is not a bookkeeping failure: never enqueue a prompt the
		// user has already withdrawn.
		if (invocation.signal.aborted) throw error;
		return undefined;
	}
}

/**
 * Execute one `/fix` invocation.
 *
 * @param {object} invocation - the command invocation.
 * @returns {{ kind: "success", text: string }} the command result.
 */
function runFix(invocation) {
	const symptom = invocation.rawInput.trim();
	invocation.agent.followup(createUserMessage({
		content: [{ type: "text", text: buildFixPrompt(symptom) }],
		// A non-user source keeps the instruction out of the user's chat bubble;
		// Chat renders it as a collapsed context/turn-trigger row instead.
		source: { kind: "fix", form: "notice", summary: "Diagnose the root cause before fixing" },
	}));
	return {
		kind: "success",
		text: "Investigating the root cause. I'll report before changing anything; confirm the fix after the report.",
	};
}

/**
 * Execute one `/feat` invocation.
 *
 * @param {object} invocation - the command invocation.
 * @returns {{ kind: "success", text: string }} the command result.
 */
function runFeat(invocation) {
	const request = invocation.rawInput.trim();
	invocation.agent.followup(createUserMessage({
		content: [{ type: "text", text: buildFeatPrompt(request) }],
		// A non-user source keeps the instruction out of the user's chat bubble;
		// Chat renders it as a collapsed context/turn-trigger row instead.
		source: { kind: "feat", form: "notice", summary: "Plan the feature before implementing" },
	}));
	return {
		kind: "success",
		text: "Planning the feature. I'll report the plan and wait for confirmation before changing anything.",
	};
}
