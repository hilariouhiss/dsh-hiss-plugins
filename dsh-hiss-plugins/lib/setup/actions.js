import { SETTING_KEYS, withSetting } from "./settings.js";

/**
 * Interpret one settings route request.
 *
 * Separate from the HTTP glue so every branch (read, valid write, unknown
 * switch, wrong value type, failed write) is testable without a server.
 *
 * @module dsh-hiss-plugins/setup/actions
 */

/** Readable text for anything a rejected promise throws. */
function message(error) {
	return error instanceof Error ? error.message : String(error);
}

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
	if (typeof body.value !== "boolean") {
		return { ok: false, error: { code: "invalid-value", message: "a switch value must be a boolean" } };
	}
	const next = withSetting(await read(), body.key, body.value);
	try {
		await write(next);
	} catch (error) {
		return { ok: false, error: { code: "write-failed", message: message(error) } };
	}
	return { ok: true, value: next };
}
