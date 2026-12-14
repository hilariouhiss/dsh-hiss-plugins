import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { findOpenspec } from "./detect.js";
import { INSTALL_COMMAND, adoptionText, workflowPrompt } from "./prompt.js";

/**
 * The OpenSpec adoption row.
 *
 * The plugin owns no OpenSpec content: the workflow lives in the host-installed
 * `openspec` CLI and, when the project ran `openspec init`, in the skills DSH
 * discovers natively. What this row adds is the mandate (use it before writing
 * code), the `/openspec` entry point, and an honest install reminder when the
 * CLI is missing. It never spawns a process and never installs anything.
 *
 * @module dsh-hiss-plugins/openspec
 */
export const name = "openspec";
export const inject = ["commands", "systemPrompt"];

/** The answer a missing CLI gets; it is the reminder, not a silent no-op. */
const MISSING = `The openspec CLI was not found on PATH. Install it yourself with \`${INSTALL_COMMAND}\`, then restart DSH — this plugin never installs it.`;

/**
 * Register the adoption section and the `/openspec` command.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context carrying `commands` and `systemPrompt`.
 */
export function apply(ctx) {
	const cli = findOpenspec();
	ctx.systemPrompt.section({
		name: "openspec:adoption",
		order: 5,
		text: adoptionText(cli),
	});
	ctx.commands.register({
		name: "openspec",
		description: "Use the installed openspec CLI for spec-driven work",
		input: { hint: "[<request>]" },
		handler: (invocation) => runOpenspec(invocation),
	});
}

/**
 * Execute one `/openspec` invocation.
 * @param {object} invocation - the command invocation.
 * @returns {{ kind: "success" | "error", text: string }} the command result.
 */
function runOpenspec(invocation) {
	// Detected per invocation, so a CLI installed after DSH started works without a
	// restart even though the section text stays at its load-time snapshot.
	const cli = findOpenspec();
	if (cli === undefined) return { kind: "error", text: MISSING };
	const request = invocation.rawInput.trim();
	invocation.agent.followup(createUserMessage({
		content: [{ type: "text", text: workflowPrompt({ request, cli }) }],
		// A non-user source keeps the instruction out of the user's chat bubble;
		// Chat renders it as a collapsed context/turn-trigger row instead.
		source: { kind: "openspec", form: "notice", summary: "Use the OpenSpec workflow" },
	}));
	return {
		kind: "success",
		text: request.length === 0 ? "Checking the OpenSpec workflow." : "Handed the request to the OpenSpec workflow.",
	};
}
