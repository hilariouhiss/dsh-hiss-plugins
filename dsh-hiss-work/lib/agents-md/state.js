import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { settingsPath } from "../setup/settings.js";

/**
 * Per-project AGENTS.md maintenance state under the harness home.
 *
 * The document is untrusted local state: a missing, corrupt or non-object file
 * reads as empty, and every write replaces the file atomically.
 *
 * @module dsh-hiss-work/agents-md/state
 */

/**
 * Where the maintenance state lives for one harness home.
 * @param {string} home - the user's home directory.
 * @returns {string} the absolute state path.
 */
export function agentsMdStatePath(home) {
	return join(dirname(settingsPath(home)), "hiss-work", "agents-md.json");
}

/**
 * Where the maintenance state lives for the current user.
 * @returns {string} the absolute state path under the real home directory.
 */
export function defaultStatePath() {
	return agentsMdStatePath(homedir());
}

/**
 * Read the state document; missing, corrupt or non-object JSON reads as empty.
 * @param {string} path - the state file path.
 * @returns {Promise<Record<string, object>>} the stored projects, or an empty object.
 */
export async function readState(path) {
	try {
		const parsed = JSON.parse(await readFile(path, "utf8"));
		return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

/**
 * Write the state document atomically: a sibling temporary file is renamed over
 * the target, so a failed write never leaves a half-written or temporary file.
 * @param {string} path - the state file path.
 * @param {object} state - the state to record.
 * @returns {Promise<void>}
 */
export async function writeState(path, state) {
	await mkdir(dirname(path), { recursive: true });
	const temporary = `${path}.${String(process.pid)}.${randomUUID()}.tmp`;
	try {
		await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`);
		await rename(temporary, path);
	} finally {
		await unlink(temporary).catch(() => {});
	}
}
