import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { openspecCommand } from "../workflow/openspec-cli.js";
import { codegraphCommand } from "../codegraph/cli.js";

/**
 * Plan the automatic project initializations a new session may trigger.
 *
 * Both commands are pure decisions: the caller supplies the settings and a file
 * probe, so the plan is testable without spawning anything. A project is rooted
 * at the nearest ancestor holding a `.git` marker (a file in a worktree); a
 * directory without one is its own root.
 *
 * @module dsh-hiss-plugins/setup/plan
 */

/** The command each initialization runs. */
export const INIT_COMMANDS = {
	openspec: openspecCommand(["init", "--tools", "none", "--no-animation", "--scope", "project"]),
	codegraph: codegraphCommand(["init", "-y"]),
};

/** The system-prompt section that owns model-facing initialization guidance. */
export const INIT_SECTION = "hiss-init:guidance";

/**
 * Model-facing guidance for the active initialization mode.
 * @param {{ mode?: unknown, workflowActive?: boolean }} input - normalized mode and workflow state.
 * @returns {string} the system-prompt text.
 */
export function initGuidance({ mode, workflowActive = false }) {
	if (mode === "always") {
		return [
			"Project initialization mode: always.",
			"dsh-hiss-plugins handles missing CodeGraph and OpenSpec artifacts in the background for new sessions.",
			"Do not initiate project initialization yourself; if an artifact is missing, continue without it, and never install or upgrade a global CLI or bypass the sandbox.",
		].join(" ");
	}
	if (mode === "smart") {
		const lines = [
			"Project initialization mode: smart.",
			"This setting is the user's standing permission to decide separately whether each missing tool should be initialized for the current task; you may initialize CodeGraph, OpenSpec, both, or neither, and you must never initialize an existing artifact.",
			"Do not ask for additional confirmation before a justified initialization: this standing permission overrides generic instructions to ask before initializing.",
			"Never install or upgrade a global CLI, download another runtime, or bypass the sandbox.",
			`- CodeGraph: initialize only when \`.codegraph\` is missing and the task needs structural code exploration (call paths, impact, architecture). For small, local, or trivial tasks that need neither that exploration nor a Full change, skip both tools. Use your normal shell tool to run \`${INIT_COMMANDS.codegraph}\` in the project root.`,
		];
		if (workflowActive) {
			lines.push(`- OpenSpec: initialize only when the workflow row is active, \`openspec/\` is missing, and the task is a Full change or the user explicitly requests OpenSpec. Direct and Focused tasks must not initialize OpenSpec. Use your normal shell tool to run \`${INIT_COMMANDS.openspec}\` in the project root.`);
		} else {
			lines.push("- OpenSpec: the workflow row is inactive, so OpenSpec initialization is not authorized; do not initialize OpenSpec.");
		}
		lines.push("Check the project root for the artifact first. In a read-only session, skip initialization and do not try to bypass the sandbox. If an initialization ends with a nonzero exit, timeout, or abort, report it, continue with available alternatives, and do not retry that initialization for the same task unless the user asks.");
		return lines.join(" ");
	}
	return "Project initialization mode: off. Do not initialize CodeGraph or OpenSpec on your own. Run an initialization only when the user explicitly requests it, then use the bundled command and respect the session sandbox. Never install or upgrade a global CLI or bypass the sandbox.";
}

/** The artifact whose presence says a project is already initialized. */
const INIT_ARTIFACTS = {
	openspec: "openspec",
	codegraph: ".codegraph",
};

/**
 * The project root for a session directory.
 * @param {string} cwd - the session's working directory.
 * @param {(path: string) => boolean} [exists] - file probe, injected for tests.
 * @returns {string} the nearest ancestor with a `.git` marker, or the directory itself.
 */
export function projectRootOf(cwd, exists = existsSync) {
	const start = resolve(cwd);
	let directory = start;
	while (true) {
		if (exists(join(directory, ".git"))) return directory;
		const parent = dirname(directory);
		if (parent === directory) return start;
		directory = parent;
	}
}

/**
 * The initializations a session should run.
 * @param {object} input - planning inputs.
 * @param {string} input.cwd - the session's working directory.
 * @param {{ initMode?: "always" | "smart" | "off" }} input.settings - the normalized bundle settings.
 * @param {(path: string) => boolean} [input.exists] - file probe, injected for tests.
 * @returns {{ key: "openspec" | "codegraph", root: string, command: string }[]} the planned runs.
 */
export function planInits({ cwd, settings, exists = existsSync }) {
	if (settings?.initMode !== "always") return [];
	const root = projectRootOf(cwd, exists);
	const plans = [];
	for (const key of Object.keys(INIT_COMMANDS)) {
		if (exists(join(root, INIT_ARTIFACTS[key]))) continue;
		plans.push({ key, root, command: INIT_COMMANDS[key] });
	}
	return plans;
}
