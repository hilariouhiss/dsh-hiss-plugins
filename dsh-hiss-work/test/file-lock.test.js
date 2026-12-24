import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { acquireFileLock, withFileLock } from "../lib/file-lock.js";

test("two file-lock holders serialize their read-modify-write sections", async () => {
	const dir = mkdtempSync(join(tmpdir(), "hiss-lock-"));
	const target = join(dir, "state.json");
	const order = [];
	let release;
	let markStarted;
	let first;
	let second;
	const firstStarted = new Promise((resolve) => { markStarted = resolve; });
	try {
		first = withFileLock(target, async () => {
			order.push("first-start");
			markStarted();
			await new Promise((resolve) => { release = resolve; });
			order.push("first-end");
		});
		await firstStarted;
		second = withFileLock(target, async () => {
			order.push("second-start");
		});
		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.deepEqual(order, ["first-start"], "the second holder waits for the first");
		release();
		await Promise.all([first, second]);
		assert.deepEqual(order, ["first-start", "first-end", "second-start"]);
	} finally {
		release?.();
		await Promise.allSettled([first, second]);
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a non-blocking file lock reports busy without running the work", async () => {
	const dir = mkdtempSync(join(tmpdir(), "hiss-lock-"));
	const target = join(dir, "init");
	const release = await acquireFileLock(target);
	try {
		let ran = false;
		const busy = await acquireFileLock(target, { wait: false });
		assert.equal(busy, undefined);
		await withFileLock(target, async () => { ran = true; }, { wait: false });
		assert.equal(ran, false);
	} finally {
		await release();
		rmSync(dir, { recursive: true, force: true });
	}
});
