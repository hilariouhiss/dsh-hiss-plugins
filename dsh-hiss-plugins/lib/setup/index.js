import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { acquireFileLock } from "../file-lock.js";
import { dispatch } from "./actions.js";
import { INIT_SECTION, initGuidance, planInits } from "./plan.js";
import { createQueue } from "./queue.js";
import { readSettings, readSettingsSync, settingsPath, writeSettings } from "./settings.js";
import { applyRulesPrompt, dispatchRules, messageOf, readRulesSync, rulesPath, workspaceList, writeRules } from "./rules.js";
import { currentWorkflowLink } from "../workflow/link.js";

/**
 * Bundle-level setup: the plugin-owned rules store and system-prompt sections,
 * the settings route the settings page and rules editors call, and the optional
 * automatic project initialization it enables.
 *
 * Background initialization runs only in `always` mode, coordinated across DSH
 * processes by a per-project lock, and never blocks a session: the
 * `agent/created` listener only plans and starts a background command when the
 * current setting is `always`. The init commands use the project directory as
 * their workdir and inherit the session's sandbox policy, so a read-only session
 * never writes; the plugin itself installs nothing.
 *
 * @module dsh-hiss-plugins/setup
 */

/** The same-origin route the browser half calls. */
export const SETTINGS_ROUTE = "/hiss-plugins/settings";

/** A request larger than this is not a switch or rule edit. */
const BODY_LIMIT = 4 * 1024 * 1024;

/** How long one initialization may run before the executor cuts it short. */
const INIT_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * Mount the rules prompt sections, the settings route and the automatic
 * initialization, each when the profile has the services it needs.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context.
 * @param {object} [options] - test seams.
 * @param {string} [options.settingsPath] - the settings document to read and write.
 * @param {string} [options.rulesPath] - the rules store to read and write.
 * @param {Function} [options.writeRules] - the rules writer, replaced by tests to hold a save in flight.
 * @param {() => boolean} [options.workflowActive] - whether the workflow row is active; defaults to the live link.
 */
export function applySetup(ctx, options = {}) {
	const path = options.settingsPath ?? settingsPath(homedir());
	const rulesFile = options.rulesPath ?? rulesPath(homedir());
	const saveRulesFile = options.writeRules ?? writeRules;
	const rules = { current: readRulesSync(rulesFile) };
	const workflowActive = options.workflowActive ?? (() => currentWorkflowLink() !== undefined);
	applyRulesPrompt(ctx, () => rules.current);
	registerInitGuidance(ctx, path, workflowActive);
	registerSettingsRoute(ctx, path, {
		storePath: rulesFile,
		readRules: () => readRulesSync(rulesFile),
		saveRules: async (next) => {
			await saveRulesFile(rulesFile, next);
			rules.current = next;
		},
		workspaceRegistry: () => serviceOf(ctx, "workspaceRegistry"),
	}, createQueue());
	registerAutoInit(ctx, path, workflowActive);
}

/** A host service when this profile has one, without requiring it. */
function serviceOf(ctx, key) {
	return typeof ctx.get === "function" ? ctx.get(key) : ctx[key];
}

/** Answer one request with JSON. */
function respond(response, status, answer) {
	response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
	response.end(JSON.stringify(answer));
}

/**
 * Serve one settings request: read the body, hand it to the dispatcher, write its answer.
 * The route is same-origin only (the host's own authorization still applies); a
 * body over the limit is refused unread.
 * @param {string} path - the settings document.
 * @param {import("node:http").IncomingMessage} request - the request.
 * @param {import("node:http").ServerResponse} response - the response.
 * @param {object} [rules] - the rules store, dispatcher dependencies and workspace lookup.
 * @param {(work: () => unknown) => Promise<unknown>} [serial] - runs one request after the previous settled.
 * @returns {Promise<void>}
 */
async function serveSettings(path, request, response, rules, serial = (work) => work()) {
	if (request.method !== "POST") {
		respond(response, 405, { ok: false, error: { code: "method-not-allowed", message: "POST only" } });
		return;
	}
	let size = 0;
	const chunks = [];
	for await (const chunk of request) {
		size += chunk.length;
		if (size > BODY_LIMIT) {
			respond(response, 413, { ok: false, error: { code: "too-large", message: "body over " + String(BODY_LIMIT) + " bytes" } });
			return;
		}
		chunks.push(chunk);
	}
	let body;
	try {
		body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
	} catch (error) {
		respond(response, 400, { ok: false, error: { code: "invalid-body", message: messageOf(error) } });
		return;
	}
	const rulesAction = body?.action === "read-rules" || body?.action === "write-rules";
	if (rulesAction && rules === undefined) {
		respond(response, 500, { ok: false, error: { code: "rules-unavailable", message: "this profile has no rules store" } });
		return;
	}
	let answer;
	try {
		// One read-modify-write at a time: two quick saves must both land.
		answer = await serial(() => {
			if (body?.action === "list-workspaces") return { ok: true, value: { workspaces: workspaceList(rules) } };
			if (rulesAction) return dispatchRules(body, rules);
			return dispatch(body, {
				read: () => readSettings(path),
				write: (next) => writeSettings(path, next),
			});
		});
	} catch (error) {
		respond(response, 500, { ok: false, error: { code: "internal", message: messageOf(error) } });
		return;
	}
	respond(response, 200, answer);
}

/** Make the active initialization mode part of each model turn's system prompt. */
function registerInitGuidance(ctx, path, workflowActive) {
	if (typeof ctx.inject !== "function") return;
	ctx.inject(["systemPrompt"], (promptCtx) => {
		const service = promptCtx.systemPrompt;
		if (service === undefined || typeof service.section !== "function") return;
		const register = () => service.section({
			name: INIT_SECTION,
			order: 8,
			interpolate: false,
			replacement: "The project initialization mode has changed.",
			retirement: "The project initialization guidance no longer applies.",
			text: () => initGuidance({
				mode: readSettingsSync(path).initMode,
				workflowActive: workflowActive(),
			}),
		});
		if (typeof promptCtx.effect === "function") {
			promptCtx.effect(() => {
				const dispose = register();
				return () => dispose?.();
			}, "hiss-plugins.init-guidance");
		} else {
			register();
		}
	});
}

/** Mount the settings route when this profile has a Web server; other profiles lose only the page. */
function registerSettingsRoute(ctx, path, rules, serial) {
	if (typeof ctx.inject !== "function") return;
	ctx.inject(["webServer"], (serverCtx) => {
		const webServer = serverCtx.webServer;
		if (webServer === undefined || typeof webServer.register !== "function" || typeof serverCtx.effect !== "function") return;
		serverCtx.effect(() => webServer.register({
			kind: "exact",
			path: SETTINGS_ROUTE,
			handler: (request, response) => serveSettings(path, request, response, rules, serial),
		}), "hiss-plugins.settings");
	});
}

/**
 * Run the planned initializations for a session whose project lacks an artifact.
 * @param {object} autoCtx - context carrying `shell`, `sandboxPolicy` and `logger`.
 * @param {object} agent - the live agent whose session directory is initialized.
 * @param {{ key: string, root: string, command: string }} plan - one planned run.
 * @param {object} policy - the session sandbox policy resolved before claiming the run.
 * @param {Set<AbortController>} controllers - live runs, aborted when the row unloads.
 * @param {() => Promise<void>} release - releases the cross-process project lock.
 * @returns {Promise<void>}
 */
async function runInit(autoCtx, agent, plan, controllers, policy, release) {
	try {
		const controller = new AbortController();
		controllers.add(controller);
		try {
			const spec = autoCtx.shell.resolve({
				command: plan.command,
				workdir: plan.root,
				timeoutMs: INIT_TIMEOUT_MS,
				signal: controller.signal,
				...(policy === undefined ? {} : { sandboxPolicy: { ...policy, workspaceRoot: plan.root } }),
			});
			const result = await (await autoCtx.shell.execute(spec)).result();
			if (result.timedOut) autoCtx.logger?.warn?.("dsh-hiss-plugins: " + plan.key + " initialization timed out in " + plan.root);
			else if (result.aborted) autoCtx.logger?.info?.("dsh-hiss-plugins: " + plan.key + " initialization was cancelled");
			else if (result.exitCode !== 0) autoCtx.logger?.warn?.("dsh-hiss-plugins: " + plan.key + " initialization failed in " + plan.root + " (exit " + String(result.exitCode) + "): " + (result.stderr?.text ?? ""));
			else autoCtx.logger?.info?.("dsh-hiss-plugins: initialized " + plan.key + " in " + plan.root);
		} finally {
			controllers.delete(controller);
		}
	} catch (error) {
		autoCtx.logger?.warn?.("dsh-hiss-plugins: " + plan.key + " initialization failed in " + plan.root + ": " + messageOf(error));
	} finally {
		await release?.().catch(() => {});
	}
}

/** Run one project's always-mode initializations in the background when a session opens. */
function registerAutoInit(ctx, path, isWorkflowActive) {
	const workflowActive = isWorkflowActive ?? (() => currentWorkflowLink() !== undefined);
	if (typeof ctx.inject !== "function") return;
	ctx.inject(["agents", "shell", "sandboxPolicy"], (autoCtx) => {
		const started = new Set();
		const controllers = new Set();
		const lockRoot = join(dirname(path), "hiss-init");
		const lockTarget = (plan) => join(lockRoot, createHash("sha256").update(plan.root + "\u0000" + plan.key).digest("hex"));
		const onCreated = ({ agent }) => {
			const cwd = agent?.session?.header?.cwd;
			if (typeof cwd !== "string" || cwd.length === 0) return;
			// The host awaits this listener before creation resolves, so plan and start
			// in a detached task: an index build must never stall a session.
			void (async () => {
				try {
					const settings = await readSettings(path);
					for (const plan of planInits({ cwd, settings })) {
						// OpenSpec initialization belongs to the workflow switch: when that row is
						// absent, the carrier still handles CodeGraph but never starts OpenSpec.
						if (plan.key === "openspec" && !workflowActive()) continue;
						let policy;
						try {
							policy = autoCtx.sandboxPolicy.resolve({ session: agent.session });
						} catch (error) {
							autoCtx.logger?.warn?.("dsh-hiss-plugins: " + plan.key + " initialization policy failed: " + messageOf(error));
							continue;
						}
						if (policy?.mode === "read-only") {
							autoCtx.logger?.info?.("dsh-hiss-plugins: skipped " + plan.key + " initialization in a read-only session");
							continue;
						}
						const key = plan.root + "\u0000" + plan.key;
						if (started.has(key)) continue;
						let release;
						try {
							release = await acquireFileLock(lockTarget(plan), { wait: false, staleMs: INIT_TIMEOUT_MS + 60_000 });
						} catch (error) {
							autoCtx.logger?.warn?.("dsh-hiss-plugins: could not lock " + plan.key + " initialization in " + plan.root + ": " + messageOf(error));
							continue;
						}
						if (release === undefined) continue;
						// The other process may have finished between planning and lock acquisition.
						if (!planInits({ cwd, settings }).some((candidate) => candidate.root === plan.root && candidate.key === plan.key)) {
							await release();
							continue;
						}
						started.add(key);
						void runInit(autoCtx, agent, plan, controllers, policy, release);
				}
				} catch (error) {
					autoCtx.logger?.warn?.("dsh-hiss-plugins: automatic initialization planning failed: " + messageOf(error));
				}
			})();
		};
		autoCtx.on("agent/created", onCreated);
		if (typeof autoCtx.effect === "function") {
			autoCtx.effect(() => () => {
				for (const controller of controllers) controller.abort();
			}, "hiss-plugins.auto-init");
		}
	});
}

export { serveSettings };
