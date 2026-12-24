import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mountAgentsMd } from "../../lib/agents-md/index.js";
import { agentsFileHash, fingerprintOf } from "../../lib/agents-md/fingerprint.js";
import { readState, writeState } from "../../lib/agents-md/state.js";
import { notifySettingsChange, readSettingsSync } from "../../lib/setup/settings.js";
import { projectRootOf } from "../../lib/setup/plan.js";

const dirs = [];
function tempDir(prefix = "hiss-agents-md-index-") {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

/** A temporary git project; `projectRootOf` only probes for a `.git` marker. */
function gitRepo() {
	const repo = tempDir("hiss-amd-repo-");
	mkdirSync(join(repo, ".git"));
	return repo;
}

/** A temporary settings document outside the real harness home. */
function tempSettings(initial = {}) {
	const path = join(tempDir("hiss-amd-settings-"), "hiss-work.json");
	writeFileSync(path, JSON.stringify(initial));
	return path;
}

/** A fake host carrying only the services the maintenance add-on touches. */
function makeHost(options = {}) {
	const calls = { warnings: [], infos: [], listeners: [], effects: [], cleanups: [], injected: [] };
	let agents = options.agents ?? [];
	const base = {
		logger: {
			info(line) { calls.infos.push(line); },
			debug() {},
			warn(line) { calls.warnings.push(line); },
			error(line) { calls.warnings.push(line); },
		},
		effect(callback, label) {
			calls.effects.push(label);
			const cleanup = callback();
			if (typeof cleanup === "function") calls.cleanups.push(cleanup);
			return cleanup ?? (() => {});
		},
		on(event, listener) {
			const entry = { event, listener, active: true };
			calls.listeners.push(entry);
			return () => { entry.active = false; };
		},
		inject(names, callback) {
			calls.injected.push(names.join(","));
			const scoped = Object.create(base);
			for (const name of names) {
				if (base[name] !== undefined) Object.defineProperty(scoped, name, { value: base[name], configurable: true, writable: true });
			}
			return callback(scoped);
		},
		agents: {
			list() { return agents; },
		},
	};
	if (options.sandboxPolicy !== undefined) base.sandboxPolicy = options.sandboxPolicy;
	if (options.get !== false) base.get = (name) => base[name];
	if (options.effect === false) delete base.effect;
	if (options.on === false) delete base.on;
	return {
		ctx: base,
		calls,
		setAgents(next) { agents = next; },
		dispose() {
			for (const cleanup of calls.cleanups.splice(0).reverse()) cleanup();
		},
		fireAgentCreated(agent) {
			for (const entry of calls.listeners.filter((item) => item.event === "agent/created" && item.active)) entry.listener({ agent });
		},
		activeListeners: (event) => calls.listeners.filter((item) => item.event === event && item.active),
	};
}

/** A fake agent with a session working directory and a follow-up recorder. */
function recordingAgent(cwd, options = {}) {
	const followups = [];
	return {
		session: { header: { cwd } },
		followups,
		followup(message) {
			if (options.throws !== undefined) throw options.throws;
			followups.push(message);
		},
	};
}

/** A temporary project, settings document, state file and fake host. */
function createEnv(options = {}) {
	const repo = options.repo ?? gitRepo();
	const root = projectRootOf(repo);
	const settingsFile = options.settingsFile ?? tempSettings(options.settings ?? {});
	const statePath = options.statePath ?? join(tempDir("hiss-amd-state-"), "agents-md.json");
	const host = makeHost({
		agents: options.agents ?? [],
		sandboxPolicy: options.sandboxPolicy,
		get: options.get,
		effect: options.effect,
		on: options.on,
	});
	return {
		repo,
		root,
		settingsFile,
		statePath,
		host,
		mount: () => mountAgentsMd(host.ctx, { settingsPath: settingsFile, statePath }),
	};
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Wait for a condition driven by the add-on's asynchronous state work. */
async function waitFor(predicate, label = "condition", timeout = 2000) {
	const deadline = Date.now() + timeout;
	while (!(await predicate())) {
		if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
		await sleep(5);
	}
}

/** Let the serialized chain and any pending filesystem work settle. */
async function settle(ms = 40) {
	await sleep(ms);
}

const entryOf = async (statePath, root) => (await readState(statePath))[root];

test("missing AGENTS.md queues one hidden agents-md notice and records pending state", async (t) => {
	const env = createEnv();
	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);

	await waitFor(async () => (await entryOf(env.statePath, env.root)) !== undefined, "pending state");
	await settle();

	assert.equal(agent.followups.length, 1, "one follow-up is queued");
	const [message] = agent.followups;
	assert.equal(message.role, "user");
	assert.deepEqual(message.source, { kind: "agents-md", form: "notice", summary: "Generate AGENTS.md for this repository" });
	assert.equal(message.content.length, 1);
	assert.equal(message.content[0].type, "text");
	const text = message.content[0].text;
	assert.ok(text.includes(env.root), "the prompt names the project root");
	assert.ok(text.includes(join(env.root, "AGENTS.md")), "the prompt names the target file");
	assert.match(text, /\/init/u, "the prompt names the init procedure");

	const entry = await entryOf(env.statePath, env.root);
	assert.equal(entry.status, "pending");
	assert.equal(entry.fingerprint, fingerprintOf(env.root));
	assert.equal(entry.agentsHash, null);
	assert.equal(entry.attempts, 1);
	assert.equal(typeof entry.queuedAt, "number");
	assert.deepEqual(env.host.calls.warnings, []);
});

test("a still-missing file queues again on a later check with attempts incremented", async (t) => {
	const env = createEnv();
	t.after(() => env.host.dispose());
	env.mount();
	const first = recordingAgent(env.repo);
	env.host.fireAgentCreated(first);
	await waitFor(async () => (await entryOf(env.statePath, env.root))?.attempts === 1, "first pending state");
	await settle();

	const second = recordingAgent(env.repo);
	env.host.fireAgentCreated(second);
	await waitFor(async () => (await entryOf(env.statePath, env.root))?.attempts === 2, "second pending state");
	await settle();

	assert.equal(first.followups.length, 1);
	assert.equal(second.followups.length, 1);
	assert.equal(second.followups[0].source.summary, "Generate AGENTS.md for this repository");
	const entry = await entryOf(env.statePath, env.root);
	assert.equal(entry.status, "pending");
	assert.equal(entry.agentsHash, null);
	assert.equal(entry.fingerprint, fingerprintOf(env.root));
});

test("a done entry at the current fingerprint queues nothing and does not rewrite state", async (t) => {
	const env = createEnv();
	writeFileSync(join(env.repo, "AGENTS.md"), "# Rules\n");
	const fingerprint = fingerprintOf(env.root);
	const hash = agentsFileHash(join(env.root, "AGENTS.md"));
	const saved = { [env.root]: { fingerprint, agentsHash: hash, status: "done", attempts: 1, queuedAt: 1700000000000 } };
	await writeState(env.statePath, saved);
	const before = readFileSync(env.statePath, "utf8");
	const mtime = statSync(env.statePath).mtimeMs;
	await sleep(20);

	const agents = [recordingAgent(env.repo), recordingAgent(env.repo)];
	const mounted = createEnv({ repo: env.repo, settingsFile: env.settingsFile, statePath: env.statePath, agents });
	t.after(() => mounted.host.dispose());
	mounted.mount();
	for (const agent of agents) mounted.host.fireAgentCreated(agent);
	await settle();

	assert.equal(agents.reduce((total, agent) => total + agent.followups.length, 0), 0, "nothing is queued");
	assert.equal(readFileSync(env.statePath, "utf8"), before, "the state file is not rewritten");
	assert.equal(statSync(env.statePath).mtimeMs, mtime, "the state file mtime is unchanged");
	assert.deepEqual(await readState(env.statePath), saved);
	assert.deepEqual(mounted.host.calls.warnings, []);
});

test("a changed repository fingerprint queues a refresh notice for an existing AGENTS.md", async (t) => {
	const repo = gitRepo();
	const env = createEnv({ repo });
	writeFileSync(join(repo, "AGENTS.md"), "# Existing\n");
	const oldFingerprint = fingerprintOf(env.root);
	const hash = agentsFileHash(join(env.root, "AGENTS.md"));
	await writeState(env.statePath, { [env.root]: { fingerprint: oldFingerprint, agentsHash: hash, status: "done", attempts: 1, queuedAt: 1 } });
	writeFileSync(join(repo, "package.json"), JSON.stringify({ name: "demo", scripts: { build: "node build.js" } }));
	const newFingerprint = fingerprintOf(env.root);
	assert.notEqual(newFingerprint, oldFingerprint, "a new manifest moves the fingerprint");

	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(repo);
	env.host.fireAgentCreated(agent);
	await waitFor(async () => (await entryOf(env.statePath, env.root))?.fingerprint === newFingerprint, "new pending state");
	await settle();

	assert.equal(agent.followups.length, 1);
	assert.deepEqual(agent.followups[0].source, { kind: "agents-md", form: "notice", summary: "Refresh AGENTS.md for this repository" });
	const text = agent.followups[0].content[0].text;
	assert.ok(text.includes(env.root));
	assert.ok(text.includes(join(env.root, "AGENTS.md")));
	const entry = await entryOf(env.statePath, env.root);
	assert.equal(entry.status, "pending");
	assert.equal(entry.agentsHash, hash);
	assert.equal(entry.fingerprint, newFingerprint);
	assert.equal(entry.attempts, 1);
});

test("a pending entry becomes done without a prompt when AGENTS.md changed", async (t) => {
	const env = createEnv();
	writeFileSync(join(env.repo, "AGENTS.md"), "version one\n");
	const fingerprint = fingerprintOf(env.root);
	const previousHash = agentsFileHash(join(env.root, "AGENTS.md"));
	await writeState(env.statePath, { [env.root]: { fingerprint, agentsHash: previousHash, status: "pending", attempts: 1, queuedAt: 55 } });
	writeFileSync(join(env.repo, "AGENTS.md"), "version two\n");
	const nextHash = agentsFileHash(join(env.root, "AGENTS.md"));
	assert.notEqual(nextHash, previousHash);

	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	await waitFor(async () => (await entryOf(env.statePath, env.root))?.status === "done", "done state");
	await settle();

	assert.equal(agent.followups.length, 0);
	assert.deepEqual(await entryOf(env.statePath, env.root), { status: "done", fingerprint, agentsHash: nextHash, attempts: 1, queuedAt: 55 });
});

test("an unchanged existing file is retried once and then finalized done without another prompt", async (t) => {
	const env = createEnv();
	writeFileSync(join(env.repo, "AGENTS.md"), "unchanged\n");
	const fingerprint = fingerprintOf(env.root);
	const hash = agentsFileHash(join(env.root, "AGENTS.md"));
	await writeState(env.statePath, { [env.root]: { fingerprint, agentsHash: hash, status: "pending", attempts: 1, queuedAt: 100 } });

	t.after(() => env.host.dispose());
	env.mount();
	const retryAgent = recordingAgent(env.repo);
	env.host.fireAgentCreated(retryAgent);
	await waitFor(async () => (await entryOf(env.statePath, env.root))?.attempts === 2, "retry pending state");
	await settle();

	assert.equal(retryAgent.followups.length, 1, "one retry is queued");
	assert.equal(retryAgent.followups[0].source.summary, "Refresh AGENTS.md for this repository");
	const retried = await entryOf(env.statePath, env.root);
	assert.equal(retried.status, "pending");
	assert.equal(retried.agentsHash, hash);
	assert.equal(retried.fingerprint, fingerprint);
	assert.notEqual(retried.queuedAt, 100, "the retry records a fresh queuedAt");

	const finalizeAgent = recordingAgent(env.repo);
	env.host.fireAgentCreated(finalizeAgent);
	await waitFor(async () => (await entryOf(env.statePath, env.root))?.status === "done", "done state");
	await settle();

	assert.equal(finalizeAgent.followups.length, 0, "the unchanged retry finalizes without a prompt");
	const finalized = await entryOf(env.statePath, env.root);
	assert.deepEqual(finalized, { status: "done", fingerprint, agentsHash: hash, attempts: 2, queuedAt: retried.queuedAt });

	const laterAgent = recordingAgent(env.repo);
	env.host.fireAgentCreated(laterAgent);
	await settle();
	assert.equal(laterAgent.followups.length, 0, "a done entry at the same fingerprint stays quiet");
	assert.deepEqual(await entryOf(env.statePath, env.root), finalized);
});

test("a fingerprint change while pending queues for the new fingerprint and resets attempts", async (t) => {
	const env = createEnv();
	writeFileSync(join(env.repo, "package.json"), "{}");
	const oldFingerprint = fingerprintOf(env.root);
	await writeState(env.statePath, { [env.root]: { fingerprint: oldFingerprint, agentsHash: null, status: "pending", attempts: 2, queuedAt: 10 } });
	writeFileSync(join(env.repo, "package.json"), JSON.stringify({ name: "changed" }));
	const newFingerprint = fingerprintOf(env.root);
	assert.notEqual(newFingerprint, oldFingerprint);

	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	await waitFor(async () => (await entryOf(env.statePath, env.root))?.fingerprint === newFingerprint, "new pending state");
	await settle();

	assert.equal(agent.followups.length, 1);
	assert.equal(agent.followups[0].source.summary, "Generate AGENTS.md for this repository");
	const entry = await entryOf(env.statePath, env.root);
	assert.equal(entry.status, "pending");
	assert.equal(entry.attempts, 1);
	assert.equal(entry.agentsHash, null);
	assert.ok(entry.queuedAt > 10);
});

test("a disabled switch queues nothing and leaves state untouched", async (t) => {
	const env = createEnv({ settings: { autoAgentsMd: false } });
	const saved = { [env.root]: { fingerprint: "stale", agentsHash: null, status: "done", attempts: 1, queuedAt: 3 } };
	await writeState(env.statePath, saved);
	const before = readFileSync(env.statePath, "utf8");
	const mtime = statSync(env.statePath).mtimeMs;
	await sleep(20);

	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	notifySettingsChange({ autoAgentsMd: false });
	await settle();

	assert.equal(agent.followups.length, 0);
	assert.equal(readFileSync(env.statePath, "utf8"), before);
	assert.equal(statSync(env.statePath).mtimeMs, mtime);
	assert.deepEqual(await readState(env.statePath), saved);
	assert.deepEqual(env.host.calls.warnings, []);
});

test("a read-only sandbox policy skips queueing without changing state", async (t) => {
	const env = createEnv({ sandboxPolicy: { resolve: () => ({ mode: "read-only" }) } });
	const saved = { [env.root]: { fingerprint: "stale", agentsHash: null, status: "done", attempts: 1, queuedAt: 4 } };
	await writeState(env.statePath, saved);
	const before = readFileSync(env.statePath, "utf8");
	await sleep(20);

	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	await settle();

	assert.equal(agent.followups.length, 0);
	assert.equal(readFileSync(env.statePath, "utf8"), before);
	assert.deepEqual(await readState(env.statePath), saved);
	assert.deepEqual(env.host.calls.warnings, []);
});

test("a read-only policy also skips finalizing a changed file and leaves state untouched", async (t) => {
	const env = createEnv({ sandboxPolicy: { resolve: () => ({ mode: "read-only" }) } });
	writeFileSync(join(env.repo, "AGENTS.md"), "v1\n");
	const fingerprint = fingerprintOf(env.root);
	const hash = agentsFileHash(join(env.root, "AGENTS.md"));
	const saved = { [env.root]: { fingerprint, agentsHash: hash, status: "pending", attempts: 1, queuedAt: 9 } };
	await writeState(env.statePath, saved);
	writeFileSync(join(env.repo, "AGENTS.md"), "v2\n");
	const before = readFileSync(env.statePath, "utf8");
	await sleep(20);

	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	await settle();

	assert.equal(agent.followups.length, 0);
	assert.equal(readFileSync(env.statePath, "utf8"), before, "the state file is not rewritten in a read-only session");
	assert.deepEqual(await readState(env.statePath), saved);
});

test("the sandbox policy is read from ctx.sandboxPolicy when ctx.get is unavailable", async (t) => {
	const env = createEnv({ get: false, sandboxPolicy: { resolve: () => ({ mode: "read-only" }) } });
	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	await settle();

	assert.equal(agent.followups.length, 0);
	assert.equal(existsSync(env.statePath), false, "no state file is created");
});

test("a throwing or missing followup logs a warning and leaves state unchanged", async (t) => {
	const env = createEnv();
	const saved = { [env.root]: { fingerprint: "stale", agentsHash: null, status: "done", attempts: 1, queuedAt: 5 } };
	await writeState(env.statePath, saved);
	const before = readFileSync(env.statePath, "utf8");
	await sleep(20);

	t.after(() => env.host.dispose());
	env.mount();
	const throwing = recordingAgent(env.repo, { throws: new Error("queue exploded") });
	env.host.fireAgentCreated(throwing);
	await waitFor(() => env.host.calls.warnings.length === 1, "warning for throwing followup");
	await settle();

	assert.equal(env.host.calls.warnings.length, 1);
	assert.match(env.host.calls.warnings[0], /^dsh-hiss-work: /);
	assert.ok(env.host.calls.warnings[0].includes("queue exploded"));
	assert.equal(readFileSync(env.statePath, "utf8"), before);

	const missing = { session: { header: { cwd: env.repo } } };
	env.host.fireAgentCreated(missing);
	await waitFor(() => env.host.calls.warnings.length === 2, "warning for missing followup");
	await settle();

	assert.match(env.host.calls.warnings[1], /^dsh-hiss-work: /);
	assert.equal(readFileSync(env.statePath, "utf8"), before);
	assert.deepEqual(await readState(env.statePath), saved);
});

test("a failing sandbox policy lookup is logged and never breaks the session", async (t) => {
	const env = createEnv({ sandboxPolicy: { resolve() { throw new Error("policy unavailable"); } } });
	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	await waitFor(() => env.host.calls.warnings.length === 1, "warning for policy failure");
	await settle();

	assert.match(env.host.calls.warnings[0], /^dsh-hiss-work: /);
	assert.ok(env.host.calls.warnings[0].includes("policy unavailable"));
	assert.equal(agent.followups.length, 0);
	assert.equal(existsSync(env.statePath), false);
});

test("mount checks open agents returned by agents.list()", async (t) => {
	const firstRepo = gitRepo();
	const secondRepo = gitRepo();
	const firstAgent = recordingAgent(firstRepo);
	const secondAgent = recordingAgent(secondRepo);
	const env = createEnv({
		agents: [firstAgent, secondAgent, { session: {} }, { session: { header: { cwd: "" } } }, null],
	});
	t.after(() => env.host.dispose());
	env.mount();

	const firstRoot = projectRootOf(firstRepo);
	const secondRoot = projectRootOf(secondRepo);
	await waitFor(async () => {
		const state = await readState(env.statePath);
		return state[firstRoot]?.status === "pending" && state[secondRoot]?.status === "pending";
	}, "both open projects checked");
	await settle();

	assert.equal(firstAgent.followups.length, 1);
	assert.equal(secondAgent.followups.length, 1);
	assert.deepEqual(env.host.calls.warnings, []);
});

test("enabling the switch through onSettingsChange checks the listed agents, while false does not schedule", async (t) => {
	const repoA = gitRepo();
	const repoB = gitRepo();
	const agentA = recordingAgent(repoA);
	const env = createEnv({ settings: { autoAgentsMd: false }, agents: [agentA] });
	t.after(() => env.host.dispose());
	env.mount();
	await settle();

	assert.equal(agentA.followups.length, 0, "disabled at mount");
	assert.equal(existsSync(env.statePath), false);

	writeFileSync(env.settingsFile, JSON.stringify({ autoAgentsMd: true }));
	notifySettingsChange(readSettingsSync(env.settingsFile));
	await waitFor(async () => (await entryOf(env.statePath, projectRootOf(repoA)))?.status === "pending", "queued after enabling");
	await settle();
	assert.equal(agentA.followups.length, 1, "enabling triggers a check for the listed agent");

	const agentB = recordingAgent(repoB);
	env.host.setAgents([agentA, agentB]);
	// The notification value gates scheduling independently of the settings file.
	notifySettingsChange({ autoAgentsMd: false });
	await settle();
	assert.equal(agentB.followups.length, 0, "a false notification schedules nothing");
	assert.equal((await readState(env.statePath))[projectRootOf(repoB)], undefined, "no state for the unscheduled project");

	notifySettingsChange({ autoAgentsMd: true });
	await waitFor(async () => (await entryOf(env.statePath, projectRootOf(repoB)))?.status === "pending", "queued after second enable");
	await settle();
	assert.equal(agentB.followups.length, 1, "the newly listed agent is checked when enabled");
});

test("two concurrent agents for one project queue only once", async (t) => {
	const repo = gitRepo();
	const root = projectRootOf(repo);
	const first = recordingAgent(repo);
	const second = recordingAgent(repo);
	const env = createEnv({ repo, agents: [first, second] });
	t.after(() => env.host.dispose());
	env.mount();

	await waitFor(async () => (await entryOf(env.statePath, root))?.status === "pending", "pending state");
	await settle();

	assert.equal(first.followups.length + second.followups.length, 1, "only one concurrent agent queues");
	const firstEntry = await entryOf(env.statePath, root);
	assert.equal(firstEntry.attempts, 1);
	assert.equal(firstEntry.agentsHash, null);

	// Two created events in the same turn coalesce the same way; a later turn checks again.
	const third = recordingAgent(repo);
	const fourth = recordingAgent(repo);
	env.host.fireAgentCreated(third);
	env.host.fireAgentCreated(fourth);
	await waitFor(async () => (await entryOf(env.statePath, root))?.attempts === 2, "second pending state");
	await settle();

	assert.equal(third.followups.length + fourth.followups.length, 1);
	assert.equal(first.followups.length + second.followups.length + third.followups.length + fourth.followups.length, 2);
});

test("disposal unsubscribes the agent and settings listeners", async (t) => {
	const env = createEnv({ settings: { autoAgentsMd: false } });
	env.mount();
	assert.ok(env.host.calls.effects.includes("hiss-work.agents-md"));
	assert.equal(env.host.activeListeners("agent/created").length, 1);
	assert.equal(env.host.calls.cleanups.length, 1);
	env.host.dispose();
	assert.equal(env.host.activeListeners("agent/created").length, 0, "the created listener is disposed");

	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	writeFileSync(env.settingsFile, JSON.stringify({ autoAgentsMd: true }));
	env.host.setAgents([agent]);
	notifySettingsChange(readSettingsSync(env.settingsFile));
	await settle();

	assert.equal(agent.followups.length, 0, "no check runs after disposal");
	assert.equal(existsSync(env.statePath), false, "no state is written after disposal");
});

test("mounting without effect support still checks agents and listens", async (t) => {
	const env = createEnv({ effect: false });
	t.after(() => env.host.dispose());
	env.mount();
	const agent = recordingAgent(env.repo);
	env.host.fireAgentCreated(agent);
	await waitFor(async () => (await entryOf(env.statePath, env.root))?.status === "pending", "pending state");
	await settle();

	assert.equal(agent.followups.length, 1);
	assert.deepEqual(env.host.calls.warnings, []);
});
