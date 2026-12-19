import test from "node:test";
import assert from "node:assert/strict";
import { dispatch } from "../../lib/setup/actions.js";

/** The store every request reads and writes. */
function makeStore(initial = { initMode: "off" }) {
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
	const store = makeStore({ initMode: "smart" });
	assert.deepEqual(await dispatch({ action: "read" }, store.deps), { ok: true, value: { initMode: "smart" } });
});

test("a valid write persists the selected mode and answers the next state", async () => {
	for (const initMode of ["always", "smart", "off"]) {
		const store = makeStore();
		const answer = await dispatch({ action: "set", key: "initMode", value: initMode }, store.deps);
		assert.deepEqual(answer, { ok: true, value: { initMode } });
		assert.deepEqual(store.calls.writes, [{ initMode }]);
	}
});

test("an unknown key or action and a non-mode value are refused without writing", async () => {
	const store = makeStore({ initMode: "smart" });
	for (const key of ["autoInitOpenspec", "autoInitCodegraph", "autoInitColgrep"]) {
		const unknown = await dispatch({ action: "set", key, value: true }, store.deps);
		assert.equal(unknown.ok, false);
		assert.equal(unknown.error.code, "invalid-setting");
	}
	for (const value of [true, "auto", "yes", "", null]) {
		const wrong = await dispatch({ action: "set", key: "initMode", value }, store.deps);
		assert.equal(wrong.ok, false);
		assert.equal(wrong.error.code, "invalid-value");
	}
	const action = await dispatch({ action: "delete" }, store.deps);
	assert.equal(action.ok, false);
	assert.equal(action.error.code, "invalid-action");
	assert.equal(store.calls.writes.length, 0, "refusals never write");
	assert.deepEqual(store.current, { initMode: "smart" });
});

test("a failed write is answered, never thrown", async () => {
	const answer = await dispatch({ action: "set", key: "initMode", value: "always" }, {
		async read() {
			return { initMode: "off" };
		},
		async write() {
			throw new Error("disk full");
		},
	});
	assert.equal(answer.ok, false);
	assert.equal(answer.error.code, "write-failed");
	assert.match(answer.error.message, /disk full/u);
});
