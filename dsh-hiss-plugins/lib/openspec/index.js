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

/** How long one PATH scan is reused across prompt assemblies. */
const DETECT_TTL_MS = 30_000;

/** The last detection plus the environment it was made for. */
let detected;
let detectedKey;
let detectedAt = 0;

/**
 * Detect the CLI, reusing the previous scan while PATH and PATHEXT are unchanged.
 * The section text runs on every prompt assembly, so an uncached scan would stat
 * every PATH entry once per request.
 * @returns {{ path: string } | undefined} the detected executable, when any.
 */
function detectCached() {
	const key = `${process.env.PATH ?? ""}\u0000${process.env.PATHEXT ?? ""}`;
	const now = Date.now();
	if (key !== detectedKey || now - detectedAt > DETECT_TTL_MS) {
		detected = findOpenspec();
		detectedKey = key;
		detectedAt = now;
	}
	return detected;
}

/** The answer a missing CLI gets; it is the reminder, not a silent no-op. */
const MISSING = `The openspec CLI was not found on PATH. Install it yourself with \`${INSTALL_COMMAND}\`; detection refreshes automatically (cached for up to 30 seconds), so no DSH restart is needed — this plugin never installs it.`;

/**
 * Register the adoption section and the `/openspec` command.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context carrying `commands` and `systemPrompt`.
 */
export function apply(ctx) {
	ctx.systemPrompt.section({
		name: "openspec:adoption",
		order: 5,
		text: () => adoptionText(detectCached()),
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
	// Detected per invocation, so a CLI installed after DSH started works without
	// a restart; the section text re-detects too, with a short 30-second cache.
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
