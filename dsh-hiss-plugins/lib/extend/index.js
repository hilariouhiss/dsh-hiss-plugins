/**
 * The `extend` row: one host half for the four extension commands and the
 * user-invocable `simplify` skill.
 *
 * `/fix` and `/feat` drive staged end-to-end fix and feature flows with targeted
 * questions; `/init` writes AGENTS.md and `/review` reports findings without
 * editing. The commands do no filesystem work of their own — the agent already
 * has the reading, search, and writing tools, and the prompt is the product.
 * `/init` is registered through an optional injection because it is the only
 * command that needs the session working directory: a profile without that
 * service keeps `/fix`, `/feat`, and `/review`.
 * `simplify` is registered through its own optional injection and uses DSH's
 * native user-invoked skill path, so it needs no host command or workflow link.
 *
 * @module dsh-hiss-plugins/extend
 */
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { buildInitPrompt } from "./init-prompt.js";
import { buildFixPrompt } from "./fix-prompt.js";
import { buildFeatPrompt } from "./feat-prompt.js";
import { buildReviewPrompt } from "./review-prompt.js";
import { simplifySkill } from "./simplify-skill.js";
import { currentWorkflowLink } from "../workflow/link.js";

export const name = "extend";
export const inject = ["commands"];

/** The command is argument-free; extra input is a usage error, not a silent no-op. */
const INIT_USAGE = "Usage: /init (no arguments)";

/** Readable text for anything a rejected promise throws. */
function messageOf(error) {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Hand one instruction to the model through the durable follow-up seam.
 * @param {object} invocation - the command invocation.
 * @param {string} text - the instruction body.
 * @param {object} source - the non-user source that keeps it out of the chat bubble.
 */
function enqueue(invocation, text, source) {
	invocation.agent.followup(createUserMessage({ content: [{ type: "text", text }], source }));
}

/**
 * Register the four extension commands.
 *
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context carrying `commands`.
 */
export function apply(ctx) {
	ctx.commands.register({
		name: "fix",
		description: "Trace a bug's root cause, choose a fix, implement and verify",
		input: { hint: "[<symptom>]" },
		handler: (invocation) => runFix(invocation),
	});
	ctx.commands.register({
		name: "feat",
		description: "Explore a feature, choose a design, implement test-first and verify",
		input: { hint: "[<feature>]" },
		handler: (invocation) => runFeat(invocation),
	});
	ctx.commands.register({
		name: "review",
		description: "Review changes and report findings without editing",
		input: { hint: "[<target>]" },
		handler: (invocation) => runReview(invocation),
	});
	ctx.inject(["workingDirectory"], (cwdCtx) => {
		cwdCtx.commands.register({
			name: "init",
			description: "Read this project and write AGENTS.md",
			handler: (invocation) => runInit(cwdCtx, invocation),
		});
	});
	ctx.inject(["skills"], (skillsCtx) => {
		skillsCtx.skills.register({
			...simplifySkill,
			source: "plugin",
			invocation: { modelInvocable: false, userInvocable: true },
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
	let cwd;
	try {
		cwd = await ctx.workingDirectory.ensure(invocation.agent, invocation.signal);
	} catch (error) {
		// A cancellation is not a bookkeeping failure: never enqueue a prompt the
		// user has already withdrawn.
		if (invocation.signal.aborted) throw error;
		return { kind: "error", text: `Cannot read the session working directory: ${messageOf(error)}` };
	}
	enqueue(invocation, buildInitPrompt(cwd), { kind: "init", form: "notice", summary: "Generate or update AGENTS.md" });
	return { kind: "success", text: "Reading this project and writing AGENTS.md." };
}

/**
 * Execute one `/fix` invocation.
 *
 * @param {object} invocation - the command invocation.
 * @returns {{ kind: "success", text: string }} the command result.
 */
function runFix(invocation) {
	const symptom = invocation.rawInput.trim();
	const linked = currentWorkflowLink();
	enqueue(invocation, linked ? linked.commandPrompt("fix", symptom) : buildFixPrompt(symptom), { kind: "fix", form: "notice", summary: "Trace the root cause, choose a fix, implement and verify" });
	return {
		kind: "success",
		text: "Investigating the root cause, choosing a fix, and then implementing and verifying it.",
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
	const linked = currentWorkflowLink();
	enqueue(invocation, linked ? linked.commandPrompt("feat", request) : buildFeatPrompt(request), { kind: "feat", form: "notice", summary: "Explore, choose, implement, and verify the feature" });
	return {
		kind: "success",
		text: "Understanding the feature, choosing a design, and then implementing it test-first and verifying.",
	};
}

/**
 * Execute one `/review` invocation.
 *
 * The review target is optional: an empty argument starts from the working tree
 * (or the last commit), while any other text is resolved by the model.
 *
 * @param {object} invocation - the command invocation.
 * @returns {{ kind: "success", text: string }} the command result.
 */
function runReview(invocation) {
	const target = invocation.rawInput.trim();
	enqueue(invocation, buildReviewPrompt(target), { kind: "review", form: "notice", summary: "Review the changes without editing them" });
	return {
		kind: "success",
		text: target === ""
			? "Reviewing the current changes. I'll report findings and change nothing."
			: `Reviewing ${target}. I'll report findings and change nothing.`,
	};
}
