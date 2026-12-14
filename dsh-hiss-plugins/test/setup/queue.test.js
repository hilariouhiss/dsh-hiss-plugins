import test from "node:test";
import assert from "node:assert/strict";
import { createQueue } from "../../lib/setup/queue.js";

test("queued work runs one item at a time, in submission order", async () => {
	const run = createQueue();
	const order = [];
	let release;
	const first = run(async () => {
		order.push("first:start");
		await new Promise((resolve) => { release = resolve; });
		order.push("first:end");
		return 1;
	});
	const second = run(async () => {
		order.push("second");
		return 2;
	});
	await Promise.resolve();
	assert.deepEqual(order, ["first:start"], "the second item waits for the first");
	release();
	assert.deepEqual(await Promise.all([first, second]), [1, 2]);
	assert.deepEqual(order, ["first:start", "first:end", "second"]);
});

test("a rejected item does not stop the queue", async () => {
	const run = createQueue();
	await assert.rejects(() => run(async () => { throw new Error("boom"); }), /boom/u);
	assert.equal(await run(async () => "next"), "next");
});
