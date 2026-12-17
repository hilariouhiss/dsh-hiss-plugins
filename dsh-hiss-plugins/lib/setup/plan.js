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

/** The artifact whose presence says a project is already initialized. */
const INIT_ARTIFACTS = {
	openspec: "openspec",
	codegraph: ".codegraph",
};

/** The settings switch that enables each initialization. */
const INIT_SETTINGS = {
	openspec: "autoInitOpenspec",
	codegraph: "autoInitCodegraph",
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
 * @param {{ autoInitOpenspec?: boolean, autoInitCodegraph?: boolean }} input.settings - the bundle switches.
 * @param {(path: string) => boolean} [input.exists] - file probe, injected for tests.
 * @returns {{ key: "openspec" | "codegraph", root: string, command: string }[]} the planned runs.
 */
export function planInits({ cwd, settings, exists = existsSync }) {
	const root = projectRootOf(cwd, exists);
	const plans = [];
	for (const key of Object.keys(INIT_COMMANDS)) {
		if (settings?.[INIT_SETTINGS[key]] !== true) continue;
		if (exists(join(root, INIT_ARTIFACTS[key]))) continue;
		plans.push({ key, root, command: INIT_COMMANDS[key] });
	}
	return plans;
}
