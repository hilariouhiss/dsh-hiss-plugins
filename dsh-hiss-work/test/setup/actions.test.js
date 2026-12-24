import test from "node:test";
import assert from "node:assert/strict";
import { dispatch } from "../../lib/setup/actions.js";
import { emptySettings } from "../../lib/setup/settings.js";

const profile = { name: "reviewer", model: { provider: "p", model: "m" }, tools: "read-only", description: "Review code.", prompt: "Be rigorous." };

/** The store every request reads and writes. */
function makeStore(initial = emptySettings()) {
	const calls = { writes: [] };
	let current = initial;
	return {
		calls,
		deps: {
			async read() {
				return current;
			},
			async write(next) {
				calls.writes.push(next);
				current = next;
			},
		},
		get current() {
			return current;
		},
	};
}

test("read answers the store as-is", async () => {
	const store = makeStore({ initMode: "smart", subagents: [profile] });
	assert.deepEqual(await dispatch({ action: "read" }, store.deps), { ok: true, value: { initMode: "smart", subagents: [profile] } });
});

test("a valid write persists the selected mode and answers the next state", async () => {
	for (const initMode of ["always", "smart", "off"]) {
		const store = makeStore();
		const answer = await dispatch({ action: "set", key: "initMode", value: initMode }, store.deps);
		assert.deepEqual(answer, { ok: true, value: { ...emptySettings(), initMode } });
		assert.deepEqual(store.calls.writes, [{ ...emptySettings(), initMode }]);
	}
});

test("Subagent profile lists persist trimmed values and clear as an empty list", async () => {
	const store = makeStore({ initMode: "smart", subagents: [] });
	const drafts = [
		{ name: " reviewer ", model: { provider: " p ", model: " m " }, tools: "read-only", description: " Review\n code. ", prompt: " Be rigorous. " },
		{ name: "tester", model: null, tools: "read-write", description: "Run tests.", prompt: "" },
	];
	const answer = await dispatch({ action: "set", key: "subagents", value: drafts }, store.deps);
	assert.deepEqual(answer, {
		ok: true,
		value: {
			...emptySettings(),
			initMode: "smart",
			subagents: [
				{ name: "reviewer", model: { provider: "p", model: "m" }, tools: "read-only", description: "Review code.", prompt: "Be rigorous." },
				{ name: "tester", model: null, tools: "read-write", description: "Run tests.", prompt: "" },
			],
		},
	});
	assert.deepEqual(await dispatch({ action: "set", key: "subagents", value: [] }, store.deps), { ok: true, value: { ...emptySettings(), initMode: "smart" } });
	assert.equal(store.calls.writes.length, 2);
});

test("an unknown key or action or invalid value is refused without writing", async () => {
	const store = makeStore({ initMode: "smart", subagents: [profile] });
	for (const key of ["subagentName", "subagentPrompt", "autoInitOpenspec", "autoInitCodegraph"]) {
		const unknown = await dispatch({ action: "set", key, value: "x" }, store.deps);
		assert.equal(unknown.ok, false);
		assert.equal(unknown.error.code, "invalid-setting");
	}
	for (const value of [true, "auto", "yes", "", null]) {
		const wrong = await dispatch({ action: "set", key: "initMode", value }, store.deps);
		assert.equal(wrong.ok, false);
		assert.equal(wrong.error.code, "invalid-value");
	}
	for (const value of [
		"nope",
		[null],
		[{ name: "lead", description: "x", prompt: "" }],
		[profile, profile],
		[{ name: "reviewer", description: " ", prompt: "" }],
		[{ name: "reviewer", description: "x", prompt: 5 }],
		[{ name: "reviewer", description: "x", prompt: "", model: { provider: "p" } }],
		[{ name: "reviewer", description: "x", prompt: "", tools: "root" }],
	]) {
		const wrong = await dispatch({ action: "set", key: "subagents", value }, store.deps);
		assert.equal(wrong.ok, false, `${JSON.stringify(value)} is refused`);
		assert.equal(wrong.error.code, "invalid-value");
	}
	const action = await dispatch({ action: "delete" }, store.deps);
	assert.equal(action.ok, false);
	assert.equal(action.error.code, "invalid-action");
	assert.equal(store.calls.writes.length, 0, "refusals never write");
	assert.deepEqual(store.current, { initMode: "smart", subagents: [profile] });
});

test("a failed write is answered, never thrown", async () => {
	const answer = await dispatch({ action: "set", key: "initMode", value: "always" }, {
		async read() {
			return { initMode: "off", subagents: [] };
		},
		async write() {
			throw new Error("disk full");
		},
	});
	assert.equal(answer.ok, false);
	assert.equal(answer.error.code, "write-failed");
	assert.match(answer.error.message, /disk full/u);
});

test("Subagent report ratio writes accept only whole percentages from 1 through 100", async () => {
	for (const value of [1, 80, 100]) {
		const store = makeStore({ initMode: "smart", subagents: [] });
		const answer = await dispatch({ action: "set", key: "subagentReportRatio", value }, store.deps);
		assert.deepEqual(answer, { ok: true, value: { ...emptySettings(), initMode: "smart", subagentReportRatio: value, subagents: [] } });
		assert.deepEqual(store.calls.writes, [{ ...emptySettings(), initMode: "smart", subagentReportRatio: value, subagents: [] }]);
	}
	const original = { initMode: "smart", subagents: [profile], subagentReportRatio: 65 };
	const store = makeStore(original);
	for (const value of [0, 101, 80.5, "80", null, undefined, Number.NaN]) {
		const wrong = await dispatch({ action: "set", key: "subagentReportRatio", value }, store.deps);
		assert.equal(wrong.ok, false, `${JSON.stringify(value)} is refused`);
		assert.equal(wrong.error.code, "invalid-value");
	}
	assert.equal(store.calls.writes.length, 0, "refusals never write");
	assert.deepEqual(store.current, original);
});

test("add-on switches accept only booleans, persist them, and answer every key", async () => {
	const keys = ["conventionalCommits", "keepAChangelog", "autoAgentsMd"];
	for (const key of keys) {
		const others = keys.filter((name) => name !== key);
		for (const value of [false, true]) {
			const stored = { initMode: "smart", subagents: [profile], [key]: !value, ...Object.fromEntries(others.map((name) => [name, false])) };
			const store = makeStore(stored);
			const answer = await dispatch({ action: "set", key, value }, store.deps);
			const expected = { ...emptySettings(), initMode: "smart", subagents: [profile], [key]: value, ...Object.fromEntries(others.map((name) => [name, false])) };
			assert.deepEqual(answer, { ok: true, value: expected });
			assert.deepEqual(store.calls.writes, [expected]);
			assert.equal(store.current[key], value);
		}
	}
	const legacy = makeStore({ initMode: "off", subagents: [] });
	assert.deepEqual(await dispatch({ action: "set", key: "conventionalCommits", value: false }, legacy.deps), {
		ok: true,
		value: { ...emptySettings(), conventionalCommits: false },
	});
	const defaults = makeStore({ initMode: "smart", subagents: [] });
	assert.deepEqual(await dispatch({ action: "set", key: "autoAgentsMd", value: false }, defaults.deps), {
		ok: true,
		value: { ...emptySettings(), initMode: "smart", autoAgentsMd: false },
	});
	const legacyAgents = makeStore({ initMode: "smart", subagents: [] });
	assert.equal((await dispatch({ action: "set", key: "conventionalCommits", value: false }, legacyAgents.deps)).value.autoAgentsMd, true, "a document lacking autoAgentsMd answers the default on");
	for (const value of ["yes", 0]) {
		const refused = makeStore({ initMode: "smart", autoAgentsMd: true });
		const wrong = await dispatch({ action: "set", key: "autoAgentsMd", value }, refused.deps);
		assert.deepEqual(wrong, { ok: false, error: { code: "invalid-value", message: "autoAgentsMd must be a boolean" } }, `autoAgentsMd=${String(value)} is refused`);
		assert.equal(refused.calls.writes.length, 0, "refusals never write");
		assert.deepEqual(refused.current, { initMode: "smart", autoAgentsMd: true });
	}
	const store = makeStore({ initMode: "smart", subagents: [profile], conventionalCommits: true, keepAChangelog: true, autoAgentsMd: true });
	for (const key of keys) {
		for (const value of ["yes", "true", "false", 1, 0, null, undefined, {}, []]) {
			const wrong = await dispatch({ action: "set", key, value }, store.deps);
			assert.deepEqual(wrong, { ok: false, error: { code: "invalid-value", message: `${key} must be a boolean` } }, `${key}=${String(value)} is refused`);
		}
	}
	assert.equal(store.calls.writes.length, 0, "refusals never write");
	assert.deepEqual(store.current, { initMode: "smart", subagents: [profile], conventionalCommits: true, keepAChangelog: true, autoAgentsMd: true });
});

test("a rejected autoAgentsMd write leaves the original settings document unchanged", async () => {
	const original = { initMode: "smart", conventionalCommits: false, keepAChangelog: true, autoAgentsMd: false };
	const store = makeStore(original);
	for (const value of ["yes", 0, "false", 1, null, undefined, {}, []]) {
		const wrong = await dispatch({ action: "set", key: "autoAgentsMd", value }, store.deps);
		assert.deepEqual(wrong, { ok: false, error: { code: "invalid-value", message: "autoAgentsMd must be a boolean" } });
	}
	assert.equal(store.calls.writes.length, 0);
	assert.deepEqual(store.current, original);
});
