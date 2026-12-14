/**
 * Model-facing copy for the OpenSpec row.
 *
 * The section text re-detects on prompt assembly with a short PATH-scan cache;
 * the command prompt is built per invocation so a request and the freshly
 * detected executable travel together.
 *
 * @module dsh-hiss-plugins/openspec/prompt
 */

/** The command a missing CLI tells the user to run themselves. */
export const INSTALL_COMMAND = "npm install -g @fission-ai/openspec@latest";

/**
 * The always-on adoption section.
 * @param {{ path: string } | undefined} cli - the detected executable, when any.
 * @returns {string} the section text.
 */
export function adoptionText(cli) {
	if (cli === undefined) {
		return [
			"The `openspec` CLI is not installed on this machine (not found on PATH), so OpenSpec's spec-driven workflow is unavailable.",
			"Never install, upgrade, or vendor it yourself: if the user asks for OpenSpec or spec-driven planning, tell them to run `" + INSTALL_COMMAND + "`; detection refreshes automatically (cached for up to 30 seconds), so no DSH restart is needed.",
		].join(" ");
	}
	return [
		"OpenSpec spec-driven development is available through the installed `openspec` CLI at " + cli.path + ".",
		"For feature or change work, use it before writing code: load a matching `openspec-*` skill with the `skill` tool when the skill catalog lists one; otherwise run `openspec instructions --json` with the bash tool and follow the returned instructions.",
		"Inspect work with `openspec list --json`, `openspec status --all --json`, and `openspec validate`; a change lives under `openspec/changes/<name>/`.",
		"Never install, upgrade, or initialize OpenSpec for the user: if the project has no `openspec/` root, ask before running `openspec init`.",
		"`/openspec <request>` starts this workflow.",
	].join(" ");
}

/**
 * The instruction `/openspec` hands the model.
 * @param {object} input - the invocation.
 * @param {string} input.request - the trimmed request text; empty means "check and report".
 * @param {{ path: string }} input.cli - the detected executable.
 * @returns {string} the follow-up message text.
 */
export function workflowPrompt({ request, cli }) {
	if (request.length === 0) {
		return [
			"Continue the OpenSpec workflow in the session's current directory.",
			"The `openspec` CLI is installed at " + cli.path + ".",
			"Run `openspec context --json`, `openspec list --json`, and `openspec instructions --json` with the bash tool, then report the project's OpenSpec state and the next step.",
			"Wait for my confirmation before creating or archiving a change. Do not install or upgrade the CLI.",
		].join(" ");
	}
	return [
		"Use OpenSpec for this request: " + request,
		"",
		"Work in the session's current directory.",
		"The `openspec` CLI is installed at " + cli.path + ".",
		"Start with `openspec context --json` and `openspec list --json` to see whether this project has an OpenSpec root.",
		"If it has none, stop and ask me before running `openspec init --tools dsh`.",
		"Otherwise read `openspec instructions --json` (or `openspec instructions <artifact> --change <name> --json`) with the bash tool and follow it. Do not install or upgrade the CLI.",
	].join("\n");
}
