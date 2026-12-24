import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

/**
 * Plugin-owned global and project rules, plus the system-prompt text they
 * contribute. The store is local state: a corrupt or hand-edited document
 * degrades to no rules instead of failing the carrier row.
 *
 * @module dsh-hiss-work/setup/rules
 */

/** The file the rules live in, under the harness home. */
export const RULES_FILE = "hiss-work-rules.json";
/** The legacy rules file, read only when the new file is absent. */
const LEGACY_RULES_FILE = "hiss-rules.json";
/** The largest single rule text accepted; DSH's own instruction budget is smaller. */
export const MAX_RULE_BYTES = 1024 * 1024;
/** The system-prompt section that carries the global rule. */
export const GLOBAL_SECTION = "hiss-work:rules-global";
/** The system-prompt section that carries the matching project rule. */
export const PROJECT_SECTION = "hiss-work:rules-project";

/** The rules with nothing configured. */
export function emptyRules() {
	return { global: "", projects: {} };
}

/**
 * Coerce anything read from disk into a usable rules object.
 * @param {unknown} raw - parsed JSON, or whatever the store produced.
 * @returns {{ global: string, projects: Record<string, string> }} the normalized rules.
 */
export function normalizeRules(raw) {
	const rules = emptyRules();
	if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return rules;
	if (typeof raw.global === "string") rules.global = raw.global;
	const projects = raw.projects;
	if (projects === null || typeof projects !== "object" || Array.isArray(projects)) return rules;
	for (const [path, text] of Object.entries(projects)) {
		if (typeof text === "string") rules.projects[path] = text;
	}
	return rules;
}

/**
 * Where the rules store lives under a harness home.
 * @param {string} home - the user's home directory.
 * @returns {string} the absolute store path.
 */
export function rulesPath(home) {
	return resolve(home, ".dsh", RULES_FILE);
}

/**
 * Read the rules synchronously; a missing or corrupt store reads as empty.
 * The prompt sections need a synchronously readable snapshot.
 * When the new store is absent, the legacy store next to it is read instead.
 * @param {string} path - the store path.
 * @returns {{ global: string, projects: Record<string, string> }} the normalized rules.
 */
export function readRulesSync(path) {
	try {
		return normalizeRules(JSON.parse(readFileSync(path, "utf8")));
	} catch (error) {
		if (error?.code !== "ENOENT") return emptyRules();
		try {
			return normalizeRules(JSON.parse(readFileSync(join(dirname(path), LEGACY_RULES_FILE), "utf8")));
		} catch {
			return emptyRules();
		}
	}
}

/**
 * Write the rules atomically: a rename never leaves a half-written store.
 * @param {string} path - the store path.
 * @param {unknown} rules - the rules to record.
 * @returns {Promise<void>}
 */
export async function writeRules(path, rules) {
	await mkdir(dirname(path), { recursive: true });
	const temporary = `${path}.${String(process.pid)}.${randomUUID()}.tmp`;
	try {
		await writeFile(temporary, `${JSON.stringify(normalizeRules(rules), null, 2)}\n`);
		await rename(temporary, path);
	} finally {
		await unlink(temporary).catch(() => {});
	}
}

/** The platform-comparable spelling of one path. */
function pathKey(path) {
	const resolved = resolve(path);
	return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

/** Whether a session directory lies at or below a workspace directory. */
function isWithin(workspacePath, cwd) {
	const root = pathKey(workspacePath);
	const target = pathKey(cwd);
	const rest = relative(root, target);
	return rest === "" || (!rest.startsWith(".." + sep) && rest !== ".." && !isAbsolute(rest));
}

/**
 * The key one project rule is stored under: an existing equivalent spelling
 * first, so a store written by hand or by another registry spelling is edited
 * in place instead of duplicated.
 * @param {Record<string, string>} projects - the stored project rules.
 * @param {string} path - the workspace path.
 * @returns {string} the key to read, write, or delete.
 */
function projectKey(projects, path) {
	const wanted = pathKey(path);
	return Object.keys(projects).find((key) => pathKey(key) === wanted) ?? path;
}

/**
 * The most specific project rule that applies to a session directory.
 * @param {unknown} rules - the normalized or raw rules.
 * @param {string | undefined} cwd - the session working directory.
 * @returns {{ path: string, text: string } | undefined} the matching rule.
 */
export function projectRuleOf(rules, cwd) {
	if (typeof cwd !== "string" || cwd === "") return undefined;
	const normalized = normalizeRules(rules);
	let match;
	let matchLength = -1;
	for (const [path, text] of Object.entries(normalized.projects)) {
		if (!isWithin(path, cwd)) continue;
		const length = pathKey(path).length;
		if (length <= matchLength) continue;
		match = { path, text };
		matchLength = length;
	}
	return match;
}

/**
 * The global section text, or the empty string when no global rule exists.
 * @param {unknown} rules - the stored rules.
 * @returns {string} the section text.
 */
export function globalRulesText(rules) {
	const text = normalizeRules(rules).global.trim();
	if (text === "") return "";
	return [
		"The following global rules apply to all work. They do not override system, developer, or direct user instructions.",
		"",
		text,
	].join("\n");
}

/**
 * The project section text for one session directory, or empty when no rule matches.
 * @param {unknown} rules - the stored rules.
 * @param {string | undefined} cwd - the session working directory.
 * @returns {string} the section text.
 */
export function projectRulesText(rules, cwd) {
	const project = projectRuleOf(rules, cwd);
	if (project === undefined) return "";
	const text = project.text.trim();
	if (text === "") return "";
	return [
		`The following project rules apply to work under \`${project.path}\`. More specific rules take precedence over broader ones. They do not override system, developer, or direct user instructions.`,
		"",
		text,
	].join("\n");
}

/**
 * The two prompt sections this feature contributes, in order.
 * @param {() => unknown} getRules - reads the current in-memory rules.
 * @returns {object[]} the section definitions.
 */
export function ruleSectionDefinitions(getRules) {
	return [
		{
			name: GLOBAL_SECTION,
			order: 6,
			interpolate: false,
			replacement: "The global rules have changed.",
			retirement: "The global rules no longer apply.",
			text: () => globalRulesText(getRules()),
		},
		{
			name: PROJECT_SECTION,
			order: 7,
			interpolate: false,
			replacement: "The project rules have changed.",
			retirement: "The project rules no longer apply.",
			text: (context) => projectRulesText(getRules(), context?.session?.header?.cwd),
		},
	];
}

/**
 * Register the rules sections when the profile has a system prompt service.
 * @param {object} ctx - host context, for the optional service injection.
 * @param {() => unknown} getRules - reads the current in-memory rules.
 * @returns {void}
 */
export function applyRulesPrompt(ctx, getRules) {
	if (typeof ctx.inject !== "function") return;
	ctx.inject(["systemPrompt"], (promptCtx) => {
		const service = promptCtx.systemPrompt;
		if (service === undefined || typeof service.section !== "function") return;
		const register = () => ruleSectionDefinitions(getRules).map((definition) => service.section(definition));
		if (typeof promptCtx.effect === "function") {
			promptCtx.effect(() => {
				const disposers = register();
				return () => {
					for (const dispose of disposers) dispose?.();
				};
			}, "hiss-work.rules-prompt");
		} else {
			register();
		}
	});
}

/** Readable text for anything a rejected promise throws. */
export function messageOf(error) {
	return error instanceof Error ? error.message : String(error);
}

/** Refuse one request with a code the browser can branch on. */
function refusal(code, message) {
	return { ok: false, error: { code, message } };
}

/**
 * One response view for the requested scope.
 * @param {"global" | "project"} scope - the rule scope.
 * @param {object} rules - the normalized rules.
 * @param {string} storePath - the store path shown in the UI.
 * @param {object} [workspace] - the resolved project workspace.
 * @returns {object} the response value.
 */
function viewOf(scope, rules, storePath, workspace) {
	const content = scope === "global" ? rules.global : (rules.projects[projectKey(rules.projects, workspace.path)] ?? "");
	return {
		scope,
		content,
		exists: content.trim() !== "",
		storePath,
		...(workspace === undefined ? {} : { workspace }),
	};
}

/**
 * Run one rules request. Dependencies are injected so the matrix is testable
 * without a host or a server.
 * @param {unknown} body - the parsed request body.
 * @param {object} deps - fresh store read, save, workspace lookup and store path.
 * @returns {Promise<{ ok: true, value: object } | { ok: false, error: { code: string, message: string } }>} the answer.
 */
export async function dispatchRules(body, deps) {
	const action = body?.action;
	if (action !== "read-rules" && action !== "write-rules") return refusal("invalid-action", `unknown action: ${String(action)}`);
	const scope = body?.scope;
	if (scope !== "global" && scope !== "project") return refusal("invalid-scope", `unknown rule scope: ${String(scope)}`);
	// Prompt sections may use a per-process cache, but a save must merge the file
	// on disk so a rule written by another DSH process is not overwritten.
	const readCurrent = deps.readRules ?? deps.getRules;
	const current = normalizeRules(readCurrent?.());
	let workspace;
	if (scope === "project") {
		const workspaceId = body?.workspaceId;
		if (typeof workspaceId !== "string" || workspaceId === "") return refusal("workspace-required", "workspaceId is required for project rules");
		const registry = deps.workspaceRegistry?.();
		if (registry === undefined || typeof registry.get !== "function") return refusal("workspace-unavailable", "this profile has no workspace registry");
		const found = registry.get(workspaceId);
		if (found === undefined || typeof found.path !== "string" || found.path === "") return refusal("workspace-not-found", `workspace ${workspaceId} does not exist`);
		workspace = { id: String(found.id ?? workspaceId), title: String(found.title ?? ""), path: found.path };
	}
	if (action === "read-rules") return { ok: true, value: viewOf(scope, current, deps.storePath, workspace) };
	const content = body?.content;
	if (typeof content !== "string") return refusal("invalid-content", "rule content must be a string");
	if (Buffer.byteLength(content, "utf8") > MAX_RULE_BYTES) return refusal("too-large", `rule content exceeds ${String(MAX_RULE_BYTES)} bytes`);
	const next = normalizeRules(current);
	if (scope === "global") next.global = content;
	else if (content.trim() === "") delete next.projects[projectKey(next.projects, workspace.path)];
	else next.projects[projectKey(next.projects, workspace.path)] = content;
	try {
		await deps.saveRules(next);
	} catch (error) {
		return refusal("write-failed", messageOf(error));
	}
	return { ok: true, value: viewOf(scope, next, deps.storePath, workspace) };
}

/**
 * The registered workspaces the project editor can target, in registry order.
 * A profile without a workspace registry answers an empty list so the page still loads.
 * @param {object} deps - the route dependencies.
 * @returns {{ id: string, title: string, path: string }[]} one row per registered workspace.
 */
export function workspaceList(deps) {
	const registry = deps?.workspaceRegistry?.();
	if (registry === undefined || typeof registry.list !== "function") return [];
	return registry.list().map((workspace) => ({
		id: String(workspace.id),
		title: String(workspace.title ?? ""),
		path: String(workspace.path),
	}));
}
