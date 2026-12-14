import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Bundle settings, owned by the carrier row.
 *
 * Two opt-in switches decide whether a new session may initialize a project
 * automatically. The document is untrusted local state: a corrupt or hand-edited
 * file degrades to both switches off instead of failing the row.
 *
 * @module dsh-hiss-plugins/setup/settings
 */

/** The switches this bundle owns, in the settings page's order. */
export const SETTING_KEYS = ["autoInitOpenspec", "autoInitCodegraph"];

/** The switches with automatic initialization off. */
export function emptySettings() {
	return { autoInitOpenspec: false, autoInitCodegraph: false };
}

/**
 * Coerce anything read from disk into a usable settings object.
 * @param {unknown} raw - parsed JSON, or whatever readSettings managed to produce.
 * @returns {{ autoInitOpenspec: boolean, autoInitCodegraph: boolean }} the normalized switches.
 */
export function normalizeSettings(raw) {
	const settings = emptySettings();
	if (raw === null || typeof raw !== "object") return settings;
	for (const key of SETTING_KEYS) if (typeof raw[key] === "boolean") settings[key] = raw[key];
	return settings;
}

/**
 * Return a copy with one switch set.
 * @param {unknown} settings - the current settings; never mutated.
 * @param {string} key - one of {@link SETTING_KEYS}.
 * @param {boolean} value - the switch position to record.
 * @returns {{ autoInitOpenspec: boolean, autoInitCodegraph: boolean }} the new settings.
 */
export function withSetting(settings, key, value) {
	const next = normalizeSettings(settings);
	if (SETTING_KEYS.includes(key) && typeof value === "boolean") next[key] = value;
	return next;
}

/**
 * Where the settings document lives under a harness home.
 * @param {string} home - the user's home directory.
 * @returns {string} the absolute settings path.
 */
export function settingsPath(home) {
	return join(home, ".dsh", "hiss-plugins.json");
}

/**
 * Read the settings document; a missing, corrupt, or unrecognizable file reads as both switches off.
 * @param {string} path - the settings path.
 * @returns {Promise<{ autoInitOpenspec: boolean, autoInitCodegraph: boolean }>} the normalized switches.
 */
export async function readSettings(path) {
	try {
		return normalizeSettings(JSON.parse(await readFile(path, "utf8")));
	} catch {
		return emptySettings();
	}
}

/**
 * Write the settings document atomically: a rename never leaves a half-written file.
 * @param {string} path - the settings path.
 * @param {unknown} settings - the switches to record.
 * @returns {Promise<void>}
 */
export async function writeSettings(path, settings) {
	await mkdir(dirname(path), { recursive: true });
	const temporary = `${path}.${String(process.pid)}.${randomUUID()}.tmp`;
	try {
		await writeFile(temporary, `${JSON.stringify(normalizeSettings(settings), null, 2)}\n`);
		await rename(temporary, path);
	} finally {
		await unlink(temporary).catch(() => {});
	}
}
