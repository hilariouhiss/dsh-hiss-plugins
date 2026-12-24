import { randomUUID } from "node:crypto";
import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * Write one JSON document atomically. A sibling temporary file is renamed over
 * the target, so a failed write never leaves a half-written or temporary file.
 * @param {string} path - the destination file.
 * @param {unknown} value - the JSON value to record.
 * @returns {Promise<void>}
 */
export async function writeJsonAtomic(path, value) {
	await mkdir(dirname(path), { recursive: true });
	const temporary = `${path}.${String(process.pid)}.${randomUUID()}.tmp`;
	try {
		await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
		await rename(temporary, path);
	} finally {
		await unlink(temporary).catch(() => {});
	}
}
