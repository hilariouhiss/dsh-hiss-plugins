import test from "node:test";
import assert from "node:assert/strict";
import { dispatch } from "../../lib/setup/actions.js";

/** The store every request reads and writes. */
function makeStore(initial = { autoInitOpenspec: false, autoInitCodegraph: false }) {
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
	const store = makeStore({ autoInitOpenspec: true, autoInitCodegraph: false });
	assert.deepEqual(await dispatch({ action: "read" }, store.deps), { ok: true, value: { autoInitOpenspec: true, autoInitCodegraph: false } });
});

test("a valid write persists the merged switches and answers the next state", async () => {
	const store = makeStore();
	const answer = await dispatch({ action: "set", key: "autoInitCodegraph", value: true }, store.deps);
	assert.deepEqual(answer, { ok: true, value: { autoInitOpenspec: false, autoInitCodegraph: true } });
	assert.deepEqual(store.calls.writes, [{ autoInitOpenspec: false, autoInitCodegraph: true }]);
});

test("an unknown switch, a non-boolean and an unknown action are refused", async () => {
	const store = makeStore();
	const unknown = await dispatch({ action: "set", key: "autoInitColgrep", value: true }, store.deps);
	assert.equal(unknown.ok, false);
	assert.equal(unknown.error.code, "invalid-setting");
	const wrong = await dispatch({ action: "set", key: "autoInitOpenspec", value: "yes" }, store.deps);
	assert.equal(wrong.ok, false);
	assert.equal(wrong.error.code, "invalid-value");
	const action = await dispatch({ action: "delete" }, store.deps);
	assert.equal(action.ok, false);
	assert.equal(action.error.code, "invalid-action");
	assert.equal(store.calls.writes.length, 0, "refusals never write");
});

test("a failed write is answered, never thrown", async () => {
	const answer = await dispatch({ action: "set", key: "autoInitOpenspec", value: true }, {
		async read() {
			return { autoInitOpenspec: false, autoInitCodegraph: false };
		},
		async write() {
			throw new Error("disk full");
		},
	});
	assert.equal(answer.ok, false);
	assert.equal(answer.error.code, "write-failed");
	assert.match(answer.error.message, /disk full/u);
});
