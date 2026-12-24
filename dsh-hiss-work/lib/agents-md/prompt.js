import { join } from "node:path";
import { buildInitPrompt } from "../extend/init-prompt.js";

/**
 * Prompt for automatic AGENTS.md maintenance: a short preamble that states why
 * the follow-up was queued, followed by the full `/init` procedure.
 *
 * @module dsh-hiss-work/agents-md/prompt
 */

/**
 * Build the hidden follow-up message for one project.
 * @param {{ root: string, exists: boolean }} options - the project root and whether AGENTS.md already exists.
 * @returns {string} the complete maintenance instruction.
 */
export function buildAgentsMdPrompt({ root, exists }) {
	const target = join(root, "AGENTS.md");
	const reason = exists
		? `\`${target}\` is outdated because the repository structure or manifests changed since the last maintenance.`
		: `\`${target}\` is missing.`;
	return [
		`Automatic AGENTS.md maintenance: the project root is \`${root}\` and the target is \`${target}\`.`,
		`${reason} Follow the \`/init\` procedure below now, without routine confirmation, to ${exists ? "update it in place" : "create it in place"}.`,
		"Edit only `AGENTS.md` and commit nothing.",
		"",
		buildInitPrompt(root),
	].join("\n");
}
