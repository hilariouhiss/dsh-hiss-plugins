import { INIT_MODES, SETTING_KEYS, isValidReportRatio, subagentsError, withSetting } from "./settings.js";
import { messageOf } from "./rules.js";

/**
 * Interpret one settings route request.
 *
 * Separate from the HTTP glue so every branch (read, valid write, unknown
 * setting, invalid mode, failed write) is testable without a server.
 *
 * @module dsh-hiss-work/setup/actions
 */

/**
 * Answer one request.
 * @param {unknown} body - the parsed request body.
 * @param {{ read: () => Promise<object>, write: (settings: object) => Promise<void> }} deps - the store.
 * @returns {Promise<{ ok: true, value: object } | { ok: false, error: { code: string, message: string } }>} the answer.
 */
export async function dispatch(body, { read, write }) {
	const action = body?.action;
	if (action === "read") return { ok: true, value: await read() };
	if (action !== "set") {
		return { ok: false, error: { code: "invalid-action", message: `unknown action: ${String(action)}` } };
	}
	if (!SETTING_KEYS.includes(body?.key)) {
		return { ok: false, error: { code: "invalid-setting", message: `unknown setting: ${String(body?.key)}` } };
	}
	const key = body.key;
	const value = body.value;
	if (key === "initMode" && (typeof value !== "string" || !INIT_MODES.includes(value))) {
		return { ok: false, error: { code: "invalid-value", message: "initMode must be always, smart, or off" } };
	}
	if (key === "subagentReportRatio" && !isValidReportRatio(value)) {
		return { ok: false, error: { code: "invalid-value", message: "subagentReportRatio must be a whole number from 1 through 100" } };
	}
	if (key === "subagents") {
		const error = subagentsError(value);
		if (error !== undefined) return { ok: false, error: { code: "invalid-value", message: error } };
	}
	if ((key === "conventionalCommits" || key === "keepAChangelog" || key === "autoAgentsMd") && typeof value !== "boolean") {
		return { ok: false, error: { code: "invalid-value", message: `${key} must be a boolean` } };
	}
	const next = withSetting(await read(), key, value);
	try {
		await write(next);
	} catch (error) {
		return { ok: false, error: { code: "write-failed", message: messageOf(error) } };
	}
	return { ok: true, value: next };
}
