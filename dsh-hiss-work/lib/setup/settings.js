import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Bundle settings, owned by the carrier row.
 *
 * The document carries the project initialization mode, the configured
 * specialist Subagents, and the add-on switches. It is untrusted
 * local state: corrupt, unknown, or legacy values degrade to defaults instead
 * of failing the row.
 *
 * @module dsh-hiss-work/setup/settings
 */

/** The settings file written under the harness home. */
const SETTINGS_FILE = "hiss-work.json";
/** The legacy settings file, read only when the new file is absent. */
const LEGACY_SETTINGS_FILE = "hiss-plugins.json";

/** The initialization modes this bundle owns. */
export const INIT_MODES = ["always", "smart", "off"];

/** The settings this bundle owns, in the settings page's order. */
export const SETTING_KEYS = ["initMode", "subagentReportRatio", "subagents", "conventionalCommits", "keepAChangelog", "autoAgentsMd"];

/** Default share of Subagents that must settle before one combined report. */
export const DEFAULT_SUBAGENT_REPORT_RATIO = 80;

/** Whether a value is a whole-number percentage from 1 through 100. */
export function isValidReportRatio(value) {
	return Number.isInteger(value) && value >= 1 && value <= 100;
}

/** Resolve the effective combined-report ratio, defaulting absent or invalid values to 80. */
export function reportRatioOf(settings) {
	return isValidReportRatio(settings?.subagentReportRatio) ? settings.subagentReportRatio : DEFAULT_SUBAGENT_REPORT_RATIO;
}

/** Quick tool-availability presets for a configured Subagent. */
export const SUBAGENT_TOOL_PRESETS = ["all", "read-only", "read-only-web", "read-write", "read-write-web"];

/** Whether a value is a valid Subagent name. */
export function isSubagentName(value) {
	return /^[a-z][a-z0-9-]{0,31}$/u.test(value) && value !== "lead";
}

/** The settings with initialization off, no configured Subagents, and every add-on switch on. */
export function emptySettings() {
	return { initMode: "off", subagents: [], conventionalCommits: true, keepAChangelog: true, autoAgentsMd: true };
}

/**
 * Normalize one configured Subagent profile, or drop it when invalid.
 * @param {unknown} raw - one stored profile.
 * @returns {{ name: string, model: { provider: string, model: string } | null, tools: string, description: string, prompt: string } | undefined} the profile.
 */
function normalizeSubagent(raw) {
	if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return undefined;
	const name = typeof raw.name === "string" ? raw.name.trim() : "";
	if (!isSubagentName(name)) return undefined;
	const description = typeof raw.description === "string" ? raw.description.trim().replace(/\s+/gu, " ") : "";
	if (description === "") return undefined;
	const prompt = typeof raw.prompt === "string" ? raw.prompt.trim() : "";
	const tools = SUBAGENT_TOOL_PRESETS.includes(raw.tools) ? raw.tools : "all";
	let model = null;
	if (raw.model !== null && raw.model !== undefined && typeof raw.model === "object" && !Array.isArray(raw.model)) {
		const provider = typeof raw.model.provider === "string" ? raw.model.provider.trim() : "";
		const modelId = typeof raw.model.model === "string" ? raw.model.model.trim() : "";
		if (provider !== "" && modelId !== "") model = { provider, model: modelId };
	}
	return { name, model, tools, description, prompt };
}

/**
 * Normalize a stored Subagent profile list, dropping invalid and duplicate names.
 * @param {unknown} raw - parsed profile array.
 * @returns {Array<{ name: string, model: { provider: string, model: string } | null, tools: string, description: string, prompt: string }>} valid profiles.
 */
export function normalizeSubagents(raw) {
	const profiles = [];
	if (!Array.isArray(raw)) return profiles;
	const seen = new Set();
	for (const item of raw) {
		const profile = normalizeSubagent(item);
		if (profile === undefined || seen.has(profile.name)) continue;
		seen.add(profile.name);
		profiles.push(profile);
	}
	return profiles;
}

/**
 * Validate one settings route write of the whole Subagent list.
 * @param {unknown} value - the proposed profile array.
 * @returns {string | undefined} a readable validation error, or undefined when valid.
 */
export function subagentsError(value) {
	if (!Array.isArray(value)) return "subagents must be an array";
	const seen = new Set();
	for (const [index, item] of value.entries()) {
		const label = `subagent ${index + 1}`;
		if (item === null || typeof item !== "object" || Array.isArray(item)) return `${label} must be an object`;
		const name = typeof item.name === "string" ? item.name.trim() : "";
		if (!isSubagentName(name)) return `${label} needs a name of 1-32 lower-case letters, digits, or hyphens starting with a letter, other than lead`;
		if (seen.has(name)) return `subagent name "${name}" is repeated`;
		seen.add(name);
		if (typeof item.description !== "string" || item.description.trim() === "") return `subagent "${name}" needs a non-empty description`;
		if (typeof item.prompt !== "string") return `subagent "${name}" prompt must be a string`;
		if (item.tools !== undefined && !SUBAGENT_TOOL_PRESETS.includes(item.tools)) return `subagent "${name}" tools must be all, read-only, read-only-web, read-write, or read-write-web`;
		if (item.model !== null && item.model !== undefined) {
			if (typeof item.model !== "object" || Array.isArray(item.model)
				|| typeof item.model.provider !== "string" || item.model.provider.trim() === ""
				|| typeof item.model.model !== "string" || item.model.model.trim() === "") {
				return `subagent "${name}" model must be empty or carry provider and model ids`;
			}
		}
	}
	return undefined;
}

/**
 * Coerce anything read from disk into a usable settings object.
 * @param {unknown} raw - parsed JSON, or whatever readSettings managed to produce.
 * @returns {{ initMode: "always" | "smart" | "off", conventionalCommits: boolean, keepAChangelog: boolean, autoAgentsMd: boolean, subagents: Array<{ name: string, model: { provider: string, model: string } | null, tools: string, description: string, prompt: string }> }} the normalized settings.
 */
export function normalizeSettings(raw) {
	const settings = emptySettings();
	if (raw === null || typeof raw !== "object") return settings;
	if (INIT_MODES.includes(raw.initMode)) {
		settings.initMode = raw.initMode;
	} else if (raw.autoInitOpenspec === true && raw.autoInitCodegraph === true) {
		// Both old opt-in switches on is the one legacy state with a single-mode equivalent.
		settings.initMode = "always";
	}
	if (isValidReportRatio(raw.subagentReportRatio)) {
		settings.subagentReportRatio = raw.subagentReportRatio;
	}
	settings.conventionalCommits = typeof raw.conventionalCommits === "boolean" ? raw.conventionalCommits : true;
	settings.keepAChangelog = typeof raw.keepAChangelog === "boolean" ? raw.keepAChangelog : true;
	settings.autoAgentsMd = typeof raw.autoAgentsMd === "boolean" ? raw.autoAgentsMd : true;
	settings.subagents = normalizeSubagents(raw.subagents);
	return settings;
}

/**
 * Return a copy with one setting set.
 * @param {unknown} settings - the current settings; never mutated.
 * @param {string} key - one of {@link SETTING_KEYS}.
 * @param {unknown} value - a valid value for that setting.
 * @returns {{ initMode: "always" | "smart" | "off", conventionalCommits: boolean, keepAChangelog: boolean, autoAgentsMd: boolean, subagents: Array<{ name: string, model: { provider: string, model: string } | null, tools: string, description: string, prompt: string }> }} the new settings.
 */
export function withSetting(settings, key, value) {
	const next = normalizeSettings(settings);
	if (key === "initMode" && INIT_MODES.includes(value)) next.initMode = value;
	else if (key === "subagentReportRatio" && isValidReportRatio(value)) next.subagentReportRatio = value;
	else if (key === "subagents" && subagentsError(value) === undefined) next.subagents = normalizeSubagents(value);
	else if (key === "conventionalCommits" && typeof value === "boolean") next.conventionalCommits = value;
	else if (key === "keepAChangelog" && typeof value === "boolean") next.keepAChangelog = value;
	else if (key === "autoAgentsMd" && typeof value === "boolean") next.autoAgentsMd = value;
	return next;
}

/** In-process listeners notified after a successful settings write. */
const settingsListeners = new Set();

/**
 * Subscribe to successful settings writes.
 * @param {(settings: object) => void} listener - called synchronously with the saved settings.
 * @returns {() => void} unsubscribe the listener.
 */
export function onSettingsChange(listener) {
	settingsListeners.add(listener);
	return () => {
		settingsListeners.delete(listener);
	};
}

/**
 * Notify every subscriber; a throwing listener never breaks the writer or later listeners.
 * @param {object} settings - the saved settings.
 * @returns {void}
 */
export function notifySettingsChange(settings) {
	for (const listener of [...settingsListeners]) {
		try {
			listener(settings);
		} catch {
			// A subscriber's failure must never fail the save or silence later subscribers.
		}
	}
}

/**
 * Where the settings document lives under a harness home.
 * @param {string} home - the user's home directory.
 * @returns {string} the absolute settings path.
 */
export function settingsPath(home) {
	return join(home, ".dsh", SETTINGS_FILE);
}

/**
 * Read the settings document; a missing, corrupt, or unrecognizable file reads as off.
 * When the new document is absent, the legacy document next to it is read instead.
 * @param {string} path - the settings path.
 * @returns {Promise<{ initMode: "always" | "smart" | "off", conventionalCommits: boolean, keepAChangelog: boolean, autoAgentsMd: boolean, subagents: Array<{ name: string, model: { provider: string, model: string } | null, tools: string, description: string, prompt: string }> }>} the normalized settings.
 */
export async function readSettings(path) {
	try {
		return normalizeSettings(JSON.parse(await readFile(path, "utf8")));
	} catch (error) {
		if (error?.code !== "ENOENT") return emptySettings();
		try {
			return normalizeSettings(JSON.parse(await readFile(join(dirname(path), LEGACY_SETTINGS_FILE), "utf8")));
		} catch {
			return emptySettings();
		}
	}
}

/**
 * Synchronous counterpart used when assembling the model prompt.
 * Falls back to the legacy document the same way as {@link readSettings}.
 * @param {string} path - the settings path.
 * @returns {{ initMode: "always" | "smart" | "off", conventionalCommits: boolean, keepAChangelog: boolean, autoAgentsMd: boolean, subagents: Array<{ name: string, model: { provider: string, model: string } | null, tools: string, description: string, prompt: string }> }} the normalized settings.
 */
export function readSettingsSync(path) {
	try {
		return normalizeSettings(JSON.parse(readFileSync(path, "utf8")));
	} catch (error) {
		if (error?.code !== "ENOENT") return emptySettings();
		try {
			return normalizeSettings(JSON.parse(readFileSync(join(dirname(path), LEGACY_SETTINGS_FILE), "utf8")));
		} catch {
			return emptySettings();
		}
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
