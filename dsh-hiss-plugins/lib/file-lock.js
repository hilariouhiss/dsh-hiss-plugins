import { mkdir, rm, stat } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * Cross-process advisory locks built from atomic directory creation.
 *
 * The in-process promise queues cannot coordinate two DSH processes writing the
 * same file. A lock is a sibling directory; EEXIST means another writer owns it.
 * A lock older than `staleMs` is treated as abandoned after a crash.
 *
 * @module dsh-hiss-plugins/file-lock
 */

/** Pause without holding a timer reference that would keep a process alive. */
function pause(ms) {
	return new Promise((resolve) => {
		const timer = setTimeout(resolve, ms);
		timer.unref?.();
	});
}

/** The sibling directory that names one target's lock. */
function lockPathOf(target) {
	return `${target}.lock`;
}

/**
 * Acquire one filesystem lock.
 * @param {string} target - the file being guarded; its lock is `${target}.lock`.
 * @param {object} [options] - lock behaviour.
 * @param {number} [options.timeoutMs] - how long a waiting caller retries.
 * @param {number} [options.retryMs] - pause between attempts.
 * @param {number} [options.staleMs] - age after which an abandoned lock is removed.
 * @param {boolean} [options.wait] - false returns undefined immediately when another holder is live.
 * @returns {Promise<(() => Promise<void>) | undefined>} the release function, or undefined when busy in non-blocking mode.
 */
export async function acquireFileLock(target, { timeoutMs = 5000, retryMs = 15, staleMs = 30_000, wait = true } = {}) {
	const lock = lockPathOf(target);
	await mkdir(dirname(lock), { recursive: true });
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		try {
			await mkdir(lock);
			return async () => {
				await rm(lock, { recursive: true, force: true }).catch(() => {});
			};
		} catch (error) {
			if (error?.code !== "EEXIST") throw error;
			let abandoned = false;
			try {
				const info = await stat(lock);
				abandoned = Date.now() - info.mtimeMs > staleMs;
			} catch (statError) {
				if (statError?.code === "ENOENT") continue;
				throw statError;
			}
			if (abandoned) {
				await rm(lock, { recursive: true, force: true }).catch(() => {});
				continue;
			}
			if (!wait) return undefined;
			if (Date.now() >= deadline) throw new Error(`timed out waiting for lock ${lock}`);
			await pause(retryMs);
		}
	}
}

/**
 * Run one read-modify-write while holding the target's filesystem lock.
 * @param {string} target - the file being guarded.
 * @param {() => unknown} work - the critical section.
 * @param {object} [options] - lock options, as for {@link acquireFileLock}.
 * @returns {Promise<unknown>} work's result, or undefined when a non-blocking lock was busy.
 */
export async function withFileLock(target, work, options = {}) {
	const release = await acquireFileLock(target, options);
	if (release === undefined) return undefined;
	try {
		return await work();
	} finally {
		await release();
	}
}
