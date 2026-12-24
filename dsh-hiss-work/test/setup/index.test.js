/**
 * The setup row's contract: the settings route the browser page calls and the
 * automatic initialization a new session may trigger. The fake host is narrow on
 * purpose — the seam must not depend on services the profile may lack.
 * @module dsh-hiss-work/test/setup
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { SETTINGS_ROUTE, applySetup, serveSettings } from "../../lib/setup/index.js";
import { GLOBAL_SECTION, PROJECT_SECTION, readRulesSync, writeRules } from "../../lib/setup/rules.js";
import { INIT_COMMANDS, INIT_SECTION } from "../../lib/setup/plan.js";
import { emptySettings, onSettingsChange, settingsPath, writeSettings } from "../../lib/setup/settings.js";

const dirs = [];
function workspace() {
	const dir = mkdtempSync(join(tmpdir(), "hiss-setup-host-"));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

const reviewerProfile = { name: "reviewer", model: { provider: "p", model: "m" }, tools: "read-only", description: "Review code.", prompt: "Be rigorous." };

/** A fake request carrying one JSON body. */
function fakeRequest(body, method = "POST") {
	return {
		method,
		async *[Symbol.asyncIterator]() {
			yield Buffer.from(body);
		},
	};
}

/** A fake response that records its status and body. */
function fakeResponse() {
	const out = { status: 0, body: "" };
	return {
		out,
		writeHead(status) {
			out.status = status;
		},
		end(text) {
			out.body = text;
		},
	};
}

/** Wait for a detached task to reach a condition. */
async function until(predicate) {
	for (let index = 0; index < 100; index += 1) {
		if (predicate()) return;
		await new Promise((resolve) => setTimeout(resolve, 10));
	}
	throw new Error("the detached initialization never settled");
}

/** A fake host plus the calls it recorded. */
function makeContext(options = {}) {
	const calls = { routes: [], effects: [], disposers: [], listeners: [], specs: [], policies: [], logs: [], executed: 0, sections: [] };
	const ctx = {
		logger: {
			info: (text) => calls.logs.push(text),
			warn: (text) => calls.logs.push(text),
			error: (text) => calls.logs.push(text),
		},
		effect(callback, name) {
			calls.effects.push(name);
			const dispose = callback();
			if (typeof dispose === "function") calls.disposers.push({ name, dispose });
			return dispose ?? (() => {});
		},
		on(event, listener) {
			calls.listeners.push({ event, listener });
			return () => {};
		},
		inject(services, callback) {
			calls.injected = (calls.injected ?? []).concat(services.join(","));
			// Only the requested services, so a wrong inject list fails here instead of in a real profile.
			const scoped = Object.create(ctx);
			for (const name of services) {
				if (ctx[name] !== undefined) Object.defineProperty(scoped, name, { value: ctx[name], configurable: true, writable: true });
			}
			return callback(scoped);
		},
		webServer: {
			register(route) {
				calls.routes.push(route);
				return () => {};
			},
		},
		shell: {
			resolve(spec) {
				calls.specs.push(spec);
				return spec;
			},
			async execute(spec) {
				calls.executed += 1;
				if (options.execute !== undefined) return options.execute(spec, calls);
				return { result: async () => options.result ?? { exitCode: 0, timedOut: false, aborted: false, stderr: { text: "" } } };
			},
		},
		sandboxPolicy: {
			resolve(request) {
				calls.policies.push(request);
				return typeof options.policy === "function" ? options.policy(request) : options.policy ?? { mode: "workspace-write", workspaceRoot: "/workspace" };
			},
		},
		systemPrompt: {
			section(definition) {
				calls.sections.push(definition);
				return () => {};
			},
		},
		workspaceRegistry: options.workspaceRegistry ?? { get() { return undefined; } },
	};
	return { calls, ctx };
}

/** One project directory with a .git marker and a nested source directory. */
function project() {
	const root = workspace();
	mkdirSync(join(root, ".git"));
	mkdirSync(join(root, "src"));
	return { root, cwd: join(root, "src") };
}

/** Apply setup with an isolated rules store, so tests never read the real home. */
function applyWithRules(ctx, options = {}) {
	return applySetup(ctx, { rulesPath: join(workspace(), "rules.json"), ...options });
}

/** The agent shape the event carries. */
function agentAt(cwd) {
	return { session: { header: { cwd } } };
}

test("the settings route is registered on the web server", () => {
	assert.equal(SETTINGS_ROUTE, "/hiss-work/settings");
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: join(workspace(), "settings.json") });
	assert.equal(calls.routes.length, 1);
	assert.equal(calls.routes[0].kind, "exact");
	assert.equal(calls.routes[0].path, "/hiss-work/settings");
	assert.equal(typeof calls.routes[0].handler, "function");
});

test("the row asks for exactly the optional services it uses", () => {
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: join(workspace(), "settings.json") });
	assert.deepEqual(calls.injected, ["systemPrompt", "systemPrompt", "webServer", "agents,shell,sandboxPolicy"]);
	assert.deepEqual(calls.effects, ["hiss-work.rules-prompt", "hiss-work.init-guidance", "hiss-work.settings", "hiss-work.auto-init"]);
});

test("a profile without the optional services still loads", () => {
	assert.doesNotThrow(() => applyWithRules({}));
	const { ctx } = makeContext();
	ctx.inject = undefined;
	assert.doesNotThrow(() => applyWithRules(ctx, { settingsPath: join(workspace(), "settings.json") }));
});

test("the route reads and writes the settings document", async () => {
	const path = join(workspace(), "settings.json");
	const read = fakeResponse();
	await serveSettings(path, fakeRequest('{"action":"read"}'), read);
	assert.equal(read.out.status, 200);
	assert.deepEqual(JSON.parse(read.out.body), { ok: true, value: emptySettings() });

	const write = fakeResponse();
	await serveSettings(path, fakeRequest('{"action":"set","key":"initMode","value":"smart"}'), write);
	assert.equal(write.out.status, 200);
	assert.equal(JSON.parse(write.out.body).ok, true);
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), initMode: "smart" });

	const profiles = [
		{ name: "reviewer", model: { provider: "p", model: "m" }, tools: "read-only", description: " Review code. ", prompt: " Be rigorous. " },
		{ name: "tester", model: null, tools: "all", description: "Run tests.", prompt: "" },
	];
	const subagentWrite = fakeResponse();
	await serveSettings(path, fakeRequest(JSON.stringify({ action: "set", key: "subagents", value: profiles })), subagentWrite);
	assert.deepEqual(JSON.parse(subagentWrite.out.body).value, {
		...emptySettings(),
		initMode: "smart",
		subagents: [
			{ name: "reviewer", model: { provider: "p", model: "m" }, tools: "read-only", description: "Review code.", prompt: "Be rigorous." },
			{ name: "tester", model: null, tools: "all", description: "Run tests.", prompt: "" },
		],
	});
	const refused = fakeResponse();
	await serveSettings(path, fakeRequest(JSON.stringify({ action: "set", key: "subagents", value: [{ name: "lead", description: "x", prompt: "" }] })), refused);
	assert.equal(JSON.parse(refused.out.body).ok, false);
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")).subagents.map((item) => item.name), ["reviewer", "tester"]);
});

test("the route refuses a non-POST method and a malformed body", async () => {
	const path = join(workspace(), "settings.json");
	const wrongMethod = fakeResponse();
	await serveSettings(path, fakeRequest("", "GET"), wrongMethod);
	assert.equal(wrongMethod.out.status, 405);
	const malformed = fakeResponse();
	await serveSettings(path, fakeRequest("{not json"), malformed);
	assert.equal(malformed.out.status, 400);
});

test("the route reads legacy settings and the first save writes the new file only", async () => {
	const home = workspace();
	const path = settingsPath(home);
	const legacy = join(home, ".dsh", "hiss-plugins.json");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	const legacyText = JSON.stringify({ initMode: "always", subagentReportRatio: 65, subagents: [reviewerProfile] });
	writeFileSync(legacy, legacyText);
	const read = fakeResponse();
	await serveSettings(path, fakeRequest('{"action":"read"}'), read);
	assert.deepEqual(JSON.parse(read.out.body), { ok: true, value: { ...emptySettings(), initMode: "always", subagentReportRatio: 65, subagents: [reviewerProfile] } });
	const write = fakeResponse();
	await serveSettings(path, fakeRequest('{"action":"set","key":"initMode","value":"smart"}'), write);
	assert.equal(JSON.parse(write.out.body).ok, true);
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), initMode: "smart", subagentReportRatio: 65, subagents: [reviewerProfile] });
	assert.equal(readFileSync(legacy, "utf8"), legacyText, "the legacy file is never modified");
});

test("a missing session directory never starts an initialization", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	const created = calls.listeners.find((entry) => entry.event === "agent/created");
	assert.ok(created !== undefined);
	created.listener({ agent: { session: {} } });
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.equal(calls.specs.length, 0);
});

test("OpenSpec auto-init is always permitted, even if a caller passes the retired workflow flag", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path, workflowActive: () => false });
	calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(project().cwd) });
	await until(() => calls.specs.length === 2);
	assert.deepEqual(calls.specs.map((spec) => spec.command), [INIT_COMMANDS.hiss, INIT_COMMANDS.codegraph]);
});

test("legacy both-on switches still initialize both missing artifacts", async () => {
	const home = workspace();
	const path = settingsPath(home);
	const legacy = join(home, ".dsh", "hiss-plugins.json");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	const legacyText = JSON.stringify({ autoInitOpenspec: true, autoInitCodegraph: true });
	writeFileSync(legacy, legacyText);
	const { root, cwd } = project();
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(cwd) });
	await until(() => calls.specs.length === 2);
	assert.deepEqual(calls.specs.map((spec) => spec.command), [INIT_COMMANDS.hiss, INIT_COMMANDS.codegraph]);
	assert.deepEqual(calls.specs.map((spec) => spec.workdir), [root, root]);
	await until(() => calls.logs.filter((line) => line.includes("initialized")).length === 2);
	assert.equal(readFileSync(legacy, "utf8"), legacyText, "reading never rewrites the legacy file");
	assert.equal(existsSync(path), false, "reading never creates the new file");
});

test("always mode initializes missing artifacts once per project", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const { root, cwd } = project();
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	const created = calls.listeners.find((entry) => entry.event === "agent/created");
	created.listener({ agent: agentAt(cwd) });
	await until(() => calls.logs.filter((line) => line.includes("initialized")).length === 2);
	assert.deepEqual(calls.specs.map((spec) => spec.command), [INIT_COMMANDS.hiss, INIT_COMMANDS.codegraph]);
	assert.ok(calls.logs.includes("dsh-hiss-work: initialized hiss in " + root), "the plan key is hiss");
	assert.equal(calls.logs.some((line) => line.includes("initialized openspec")), false, "the old plan key is gone");
	assert.deepEqual(calls.specs.map((spec) => spec.workdir), [root, root]);
	assert.equal(calls.policies.length, 2);
	for (const policy of calls.policies) assert.deepEqual(policy.session, agentAt(cwd).session);
	for (const spec of calls.specs) {
		assert.equal(spec.sandboxPolicy.mode, "workspace-write");
		assert.equal(spec.sandboxPolicy.workspaceRoot, root, "the init may write at the project root, not only at the session directory");
	}
	assert.equal(calls.executed, 2);

	created.listener({ agent: agentAt(cwd) });
	await new Promise((resolve) => setTimeout(resolve, 30));
	assert.equal(calls.specs.length, 2, "the same project is initialized once per process");
	assert.equal(calls.executed, 2);
});

test("smart, off and missing settings never start background initialization", async () => {
	for (const [name, initMode] of [["missing", undefined], ["smart", "smart"], ["off", "off"]]) {
		const path = join(workspace(), "settings.json");
		if (initMode !== undefined) await writeSettings(path, { initMode });
		const item = makeContext();
		applyWithRules(item.ctx, { settingsPath: path });
		item.calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(project().cwd) });
		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.equal(item.calls.specs.length, 0, `${name} starts no background run`);
		assert.equal(item.calls.executed, 0, `${name} executes nothing`);
	}
});

test("existing artifacts and read-only sessions start nothing in always mode", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const initialized = project();
	mkdirSync(join(initialized.root, ".hiss"));
	mkdirSync(join(initialized.root, ".codegraph"));
	const present = makeContext();
	applyWithRules(present.ctx, { settingsPath: path });
	present.calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(initialized.cwd) });
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.equal(present.calls.specs.length, 0, "both artifacts already exist");

	const readOnly = makeContext({ policy: { mode: "read-only", workspaceRoot: "/workspace" } });
	applyWithRules(readOnly.ctx, { settingsPath: path });
	readOnly.calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(project().cwd) });
	await until(() => readOnly.calls.policies.length === 2);
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.equal(readOnly.calls.specs.length, 0);
	assert.equal(readOnly.calls.executed, 0, "a read-only session never writes");
});

test("always mode skips an existing artifact and runs the remaining bundled command", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const { root, cwd } = project();
	mkdirSync(join(root, ".hiss"));
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(cwd) });
	await until(() => calls.executed === 1);
	assert.deepEqual(calls.specs.map((spec) => spec.command), [INIT_COMMANDS.codegraph]);
	assert.equal(calls.specs[0].workdir, root);
});

test("a failing initialization is logged, never thrown", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const { calls, ctx } = makeContext({ result: { exitCode: 1, timedOut: false, aborted: false, stderr: { text: "boom" } } });
	applyWithRules(ctx, { settingsPath: path });
	calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(project().cwd) });
	await until(() => calls.executed > 0);
	assert.ok(calls.logs.some((line) => line.startsWith("dsh-hiss-work: ") && line.includes("failed") && line.includes("boom")));
	assert.equal(calls.logs.some((line) => line.startsWith("dsh-hiss-plugins: ")), false);
});
test("the rules prompt sections carry the store and update after a save", async () => {
	const settings = join(workspace(), "settings.json");
	const rulesFile = join(workspace(), "rules.json");
	const root = resolve("/repo");
	await writeRules(rulesFile, { global: "global rule", projects: { [root]: "project rule" } });
	const { calls, ctx } = makeContext({
		workspaceRegistry: { get(id) { return id === "w1" ? { id: "w1", title: "Repo", path: root } : undefined; } },
	});
	applyWithRules(ctx, { settingsPath: settings, rulesPath: rulesFile });
	assert.deepEqual(calls.sections.map((section) => section.name), [GLOBAL_SECTION, PROJECT_SECTION, INIT_SECTION]);
	assert.deepEqual(calls.sections.map((section) => section.order), [6, 7, 8]);
	assert.deepEqual(calls.sections.map((section) => section.interpolate), [false, false, false]);
	assert.match(calls.sections[0].text(), /global rule/u);
	assert.match(calls.sections[1].text({ session: { header: { cwd: join(root, "src") } } }), /project rule/u);
	const response = fakeResponse();
	await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "global", content: "new global" })), response);
	assert.equal(response.out.status, 200);
	assert.match(calls.sections[0].text(), /new global/u);
});

test("the settings route reads and writes plugin rules", async () => {
	const rulesFile = join(workspace(), "rules.json");
	const root = resolve("/repo");
	const { calls, ctx } = makeContext({
		workspaceRegistry: { get(id) { return id === "w1" ? { id: "w1", title: "Repo", path: root } : undefined; } },
	});
	applyWithRules(ctx, { settingsPath: join(workspace(), "settings.json"), rulesPath: rulesFile });
	const handler = calls.routes[0].handler;
	const initial = fakeResponse();
	await handler(fakeRequest(JSON.stringify({ action: "read-rules", scope: "global" })), initial);
	assert.deepEqual(JSON.parse(initial.out.body), {
		ok: true,
		value: { scope: "global", content: "", exists: false, storePath: rulesFile },
	});
	const globalWrite = fakeResponse();
	await handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "global", content: "global" })), globalWrite);
	assert.equal(JSON.parse(globalWrite.out.body).ok, true);
	assert.equal(readRulesSync(rulesFile).global, "global");
	const projectWrite = fakeResponse();
	await handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "project", workspaceId: "w1", content: "project" })), projectWrite);
	assert.equal(JSON.parse(projectWrite.out.body).value.workspace.path, root);
	assert.equal(readRulesSync(rulesFile).projects[root], "project");
	const projectRead = fakeResponse();
	await handler(fakeRequest(JSON.stringify({ action: "read-rules", scope: "project", workspaceId: "w1" })), projectRead);
	assert.equal(JSON.parse(projectRead.out.body).value.content, "project");
});

test("an unknown workspace is refused without touching the store", async () => {
	const rulesFile = join(workspace(), "rules.json");
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: join(workspace(), "settings.json"), rulesPath: rulesFile });
	const response = fakeResponse();
	await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "project", workspaceId: "missing", content: "x" })), response);
	assert.equal(JSON.parse(response.out.body).ok, false);
	assert.equal(JSON.parse(response.out.body).error.code, "workspace-not-found");
	assert.deepEqual(readRulesSync(rulesFile), { global: "", projects: {} });
});

test("the settings route lists the registered workspaces", async () => {
	const root = resolve("/repo");
	const { calls, ctx } = makeContext({
		workspaceRegistry: {
			get() { return undefined; },
			list() { return [{ id: "w1", title: "Repo", path: root }]; },
		},
	});
	applyWithRules(ctx, { settingsPath: join(workspace(), "settings.json"), rulesPath: join(workspace(), "rules.json") });
	const response = fakeResponse();
	await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "list-workspaces" })), response);
	assert.equal(response.out.status, 200);
	assert.deepEqual(JSON.parse(response.out.body), {
		ok: true,
		value: { workspaces: [{ id: "w1", title: "Repo", path: root }] },
	});
});

test("the route reads legacy rules and the first save writes the new store only", async () => {
	const home = workspace();
	const rulesFile = join(home, ".dsh", "hiss-work-rules.json");
	const legacy = join(home, ".dsh", "hiss-rules.json");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	const root = resolve("/repo");
	const legacyText = JSON.stringify({ global: "legacy global", projects: { [root]: "legacy project" } });
	writeFileSync(legacy, legacyText);
	const { calls, ctx } = makeContext({
		workspaceRegistry: { get: (id) => (id === "w1" ? { id: "w1", title: "Repo", path: root } : undefined) },
	});
	applyWithRules(ctx, { settingsPath: join(home, ".dsh", "hiss-work.json"), rulesPath: rulesFile });
	const handler = calls.routes[0].handler;
	const read = fakeResponse();
	await handler(fakeRequest(JSON.stringify({ action: "read-rules", scope: "project", workspaceId: "w1" })), read);
	assert.equal(JSON.parse(read.out.body).value.content, "legacy project");
	const write = fakeResponse();
	await handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "global", content: "new global" })), write);
	assert.equal(JSON.parse(write.out.body).ok, true);
	assert.deepEqual(JSON.parse(readFileSync(rulesFile, "utf8")), { global: "new global", projects: { [root]: "legacy project" } });
	assert.equal(readFileSync(legacy, "utf8"), legacyText, "the legacy store is never modified");
});

test("a rules save preserves a global rule another process wrote after this row loaded", async () => {
	const rulesFile = join(workspace(), "rules.json");
	const root = resolve("/repo");
	await writeRules(rulesFile, { global: "old global", projects: { [root]: "old project" } });
	const { calls, ctx } = makeContext({
		workspaceRegistry: { get: (id) => (id === "w1" ? { id: "w1", title: "Repo", path: root } : undefined) },
	});
	applyWithRules(ctx, { settingsPath: join(workspace(), "settings.json"), rulesPath: rulesFile });
	// The other DSH process saves a global rule after this process cached the old store.
	await writeRules(rulesFile, { global: "fresh global from Web", projects: { [root]: "old project" } });
	const response = fakeResponse();
	await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "project", workspaceId: "w1", content: "new project" })), response);
	assert.equal(JSON.parse(response.out.body).ok, true);
	const stored = readRulesSync(rulesFile);
	assert.equal(stored.global, "fresh global from Web");
	assert.equal(stored.projects[root], "new project");
	assert.match(calls.sections[0].text(), /fresh global from Web/u);
});

test("the settings route's queue waits for an in-flight rules save before starting the next", async () => {
	const rulesFile = join(workspace(), "rules.json");
	const root = resolve("/repo");
	let releaseFirst;
	let firstStarted;
	const started = new Promise((resolve) => { firstStarted = resolve; });
	const events = [];
	const { calls, ctx } = makeContext({
		workspaceRegistry: { get: (id) => (id === "w1" ? { id: "w1", title: "Repo", path: root } : undefined) },
	});
	applyWithRules(ctx, {
		settingsPath: join(workspace(), "settings.json"),
		rulesPath: rulesFile,
		writeRules: async (path, next) => {
			events.push(["start", next.global ?? next.projects[root]]);
			if (events.length === 1) {
				firstStarted();
				await new Promise((resolve) => { releaseFirst = resolve; });
			}
			await writeRules(path, next);
			events.push(["end", next.global ?? next.projects[root]]);
		},
	});
	const handler = calls.routes[0].handler;
	const first = fakeResponse();
	const pendingFirst = handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "global", content: "first" })), first);
	await started;
	const second = fakeResponse();
	const pendingSecond = handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "project", workspaceId: "w1", content: "second" })), second);
	await new Promise((resolve) => setTimeout(resolve, 30));
	assert.deepEqual(events.map((entry) => entry[0]), ["start"], "the second save waits behind the first");
	releaseFirst();
	await Promise.all([pendingFirst, pendingSecond]);
	assert.deepEqual(events.map((entry) => entry[0]), ["start", "end", "start", "end"]);
	assert.deepEqual(readRulesSync(rulesFile), { global: "first", projects: { [root]: "second" } });
});

test("a read-only session does not consume the project's one initialization for a writable session", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const { root, cwd } = project();
	mkdirSync(join(root, ".codegraph"));
	let mode = "read-only";
	const { calls, ctx } = makeContext({ policy: () => ({ mode, workspaceRoot: "/workspace" }) });
	applyWithRules(ctx, { settingsPath: path });
	const created = calls.listeners.find((entry) => entry.event === "agent/created");
	created.listener({ agent: agentAt(cwd) });
	await until(() => calls.policies.length > 0);
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.equal(calls.specs.length, 0);
	mode = "workspace-write";
	created.listener({ agent: agentAt(cwd) });
	await until(() => calls.specs.length > 0);
	assert.equal(calls.executed, 1);
});

test("unloading the row aborts an in-flight auto-initialization", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const { root, cwd } = project();
	mkdirSync(join(root, ".codegraph"));
	const { calls, ctx } = makeContext({
		execute(spec) {
			return {
				result: () => new Promise((resolve) => {
					spec.signal.addEventListener("abort", () => resolve({ exitCode: null, timedOut: false, aborted: true, stderr: { text: "" } }), { once: true });
				}),
			};
		},
	});
	applyWithRules(ctx, { settingsPath: path });
	calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(cwd) });
	await until(() => calls.specs.length === 1);
	const disposer = calls.disposers.find((entry) => entry.name === "hiss-work.auto-init");
	assert.ok(disposer, "the auto-init row registers its cleanup effect");
	disposer.dispose();
	assert.equal(calls.specs[0].signal.aborted, true);
});

test("two DSH rows on one settings file do not initialize the same project concurrently", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "always" });
	const { root, cwd } = project();
	mkdirSync(join(root, ".codegraph"));
	let releaseFirst;
	const first = makeContext({
		execute() {
			return {
				result: () => new Promise((resolve) => {
					releaseFirst = () => resolve({ exitCode: 0, timedOut: false, aborted: false, stderr: { text: "" } });
				}),
			};
		},
	});
	const second = makeContext();
	applyWithRules(first.ctx, { settingsPath: path });
	applyWithRules(second.ctx, { settingsPath: path });
	first.calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(cwd) });
	await until(() => first.calls.specs.length > 0);
	second.calls.listeners.find((entry) => entry.event === "agent/created").listener({ agent: agentAt(cwd) });
	await new Promise((resolve) => setTimeout(resolve, 60));
	assert.equal(second.calls.specs.length, 0, "the second row leaves the project to the live lock holder");
	assert.ok(existsSync(join(root, ".git")));
	releaseFirst?.();
	await until(() => first.calls.executed === 1);
	await new Promise((resolve) => setTimeout(resolve, 30));
	const lockDir = join(path, "..", "hiss-work-init");
	await until(() => existsSync(lockDir) && readdirSync(lockDir).length === 0);
	assert.equal(readdirSync(lockDir).length, 0, "the init lock is removed after the command settles");
	assert.equal(existsSync(join(path, "..", "hiss-init")), false, "the legacy lock directory is never used");
});

test("initialization guidance follows saved modes between prompt reads", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "off" });
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	const section = calls.sections.find((entry) => entry.name === INIT_SECTION);
	assert.ok(section, "the initialization prompt section is registered");
	assert.equal(INIT_SECTION, "hiss-work:init-guidance");
	assert.match(section.text(), /Project initialization mode: off/u);

	const response = fakeResponse();
	await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "set", key: "initMode", value: "smart" })), response);
	assert.equal(JSON.parse(response.out.body).ok, true);
	let text = section.text();
	assert.match(text, /Project initialization mode: smart/u, "a saved mode guides the next prompt read without restart");
	assert.ok(text.includes(INIT_COMMANDS.codegraph));
	assert.ok(text.includes(INIT_COMMANDS.hiss), "OpenSpec permission is always granted in smart mode");

	await writeSettings(path, { initMode: "always" });
	text = section.text();
	assert.match(text, /Project initialization mode: always/u);
	assert.equal(text.includes(INIT_COMMANDS.codegraph), false);
	assert.equal(text.includes(INIT_COMMANDS.hiss), false);
});

test("a saved mode change guides subsequent new sessions without reloading the row", async () => {
	const path = join(workspace(), "settings.json");
	await writeSettings(path, { initMode: "off" });
	const first = project();
	const second = project();
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	const created = calls.listeners.find((entry) => entry.event === "agent/created");
	created.listener({ agent: agentAt(first.cwd) });
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.equal(calls.specs.length, 0, "off schedules nothing");
	await writeSettings(path, { initMode: "always" });
	created.listener({ agent: agentAt(second.cwd) });
	await until(() => calls.specs.length === 2);
	assert.deepEqual(calls.specs.map((spec) => spec.workdir), [second.root, second.root]);
});

test("a successful settings write through the route notifies subscribers with the saved settings", async () => {
	const path = join(workspace(), "settings.json");
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	const seen = [];
	const unsubscribe = onSettingsChange((settings) => seen.push(settings));
	try {
		const read = fakeResponse();
		await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "read" })), read);
		assert.equal(JSON.parse(read.out.body).ok, true);
		assert.equal(seen.length, 0, "reads do not notify");
		const write = fakeResponse();
		await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "set", key: "keepAChangelog", value: false })), write);
		assert.equal(JSON.parse(write.out.body).ok, true);
		assert.equal(seen.length, 1);
		assert.deepEqual(seen[0], { ...emptySettings(), keepAChangelog: false });
		assert.deepEqual(seen[0], JSON.parse(write.out.body).value);
		assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), seen[0]);
		const rulesWrite = fakeResponse();
		await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "write-rules", scope: "global", content: "rule" })), rulesWrite);
		assert.equal(JSON.parse(rulesWrite.out.body).ok, true);
		assert.equal(seen.length, 1, "rules writes stay unaffected");
		unsubscribe();
		const after = fakeResponse();
		await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "set", key: "conventionalCommits", value: false })), after);
		assert.equal(JSON.parse(after.out.body).ok, true);
		assert.equal(seen.length, 1, "an unsubscribed listener hears nothing");
	} finally {
		unsubscribe();
	}
});

test("a throwing settings subscriber does not fail the save and others still run", async () => {
	const path = join(workspace(), "settings.json");
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	const seen = [];
	const unsubscribeThrowing = onSettingsChange(() => {
		throw new Error("subscriber exploded");
	});
	const unsubscribeRecording = onSettingsChange((settings) => seen.push(settings));
	try {
		const response = fakeResponse();
		await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "set", key: "conventionalCommits", value: false })), response);
		assert.equal(response.out.status, 200);
		assert.equal(JSON.parse(response.out.body).ok, true);
		assert.deepEqual(seen, [{ ...emptySettings(), conventionalCommits: false }]);
		assert.equal(JSON.parse(readFileSync(path, "utf8")).conventionalCommits, false);
	} finally {
		unsubscribeThrowing();
		unsubscribeRecording();
	}
});

test("a failed settings write does not notify subscribers", async () => {
	const path = join(workspace(), "settings.json");
	mkdirSync(path);
	const { calls, ctx } = makeContext();
	applyWithRules(ctx, { settingsPath: path });
	const seen = [];
	const unsubscribe = onSettingsChange((settings) => seen.push(settings));
	try {
		const response = fakeResponse();
		await calls.routes[0].handler(fakeRequest(JSON.stringify({ action: "set", key: "conventionalCommits", value: false })), response);
		assert.equal(response.out.status, 200);
		const answer = JSON.parse(response.out.body);
		assert.equal(answer.ok, false);
		assert.equal(answer.error.code, "write-failed");
		assert.deepEqual(seen, []);
	} finally {
		unsubscribe();
	}
});
