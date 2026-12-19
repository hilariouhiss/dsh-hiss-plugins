import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Bundle settings, owned by the carrier row.
 *
 * One tri-state switch decides how a project may be initialized. The document
 * is untrusted local state: a corrupt, unrecognized, or legacy mixed file
 * degrades to off instead of failing the row.
 *
 * @module dsh-hiss-plugins/setup/settings
 */

/** The initialization modes this bundle owns. */
export const INIT_MODES = ["always", "smart", "off"];

/** The switches this bundle owns, in the settings page's order. */
export const SETTING_KEYS = ["initMode"];

/** The settings with initialization off. */
export function emptySettings() {
	return { initMode: "off" };
}

/**
 * Coerce anything read from disk into a usable settings object.
 * @param {unknown} raw - parsed JSON, or whatever readSettings managed to produce.
 * @returns {{ initMode: "always" | "smart" | "off" }} the normalized setting.
 */
export function normalizeSettings(raw) {
	const settings = emptySettings();
	if (raw === null || typeof raw !== "object") return settings;
	if (INIT_MODES.includes(raw.initMode)) {
		settings.initMode = raw.initMode;
		return settings;
	}
	// Both old opt-in switches on is the one legacy state with a single-mode equivalent.
	if (raw.autoInitOpenspec === true && raw.autoInitCodegraph === true) settings.initMode = "always";
	return settings;
}

/**
 * Return a copy with initMode set.
 * @param {unknown} settings - the current settings; never mutated.
 * @param {string} key - one of {@link SETTING_KEYS}.
 * @param {unknown} value - one of {@link INIT_MODES}.
 * @returns {{ initMode: "always" | "smart" | "off" }} the new settings.
 */
export function withSetting(settings, key, value) {
	const next = normalizeSettings(settings);
	if (key === "initMode" && INIT_MODES.includes(value)) next.initMode = value;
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
 * Read the settings document; a missing, corrupt, or unrecognizable file reads as off.
 * @param {string} path - the settings path.
 * @returns {Promise<{ initMode: "always" | "smart" | "off" }>} the normalized setting.
 */
export async function readSettings(path) {
	try {
		return normalizeSettings(JSON.parse(await readFile(path, "utf8")));
	} catch {
		return emptySettings();
	}
}

/**
 * Synchronous counterpart used when assembling the model prompt.
 * @param {string} path - the settings path.
 * @returns {{ initMode: "always" | "smart" | "off" }} the normalized setting.
 */
export function readSettingsSync(path) {
	try {
		return normalizeSettings(JSON.parse(readFileSync(path, "utf8")));
	} catch {
		return emptySettings();
	}
}

/**
 * Write the settings document atomically: a rename never leaves a half-written file.
 * @param {string} path - the settings path.
 * @param {unknown} settings - the setting to record.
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
