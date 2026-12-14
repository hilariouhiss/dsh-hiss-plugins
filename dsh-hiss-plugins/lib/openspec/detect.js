import { statSync } from "node:fs";
import { join } from "node:path";

/**
 * Locate the `openspec` CLI on the host PATH.
 *
 * The plugin never installs or vendors the CLI; it reports the executable the
 * machine already has so the model can run it with the bash tool. Windows needs
 * the PATHEXT walk because npm installs a `openspec.cmd` shim, while POSIX
 * installs a bare executable. A same-named directory is not a CLI.
 *
 * @module dsh-hiss-plugins/openspec/detect
 */

/** Default file probe: a regular file, never a directory. */
function isFile(path) {
	try {
		return statSync(path).isFile();
	} catch {
		return false;
	}
}

/**
 * The executable extensions Windows should try, in PATHEXT order, with the bare
 * name last (an npm global install also writes the POSIX sh shim there).
 * @param {string | undefined} pathExt - the raw `PATHEXT` value.
 * @returns {string[]} candidate suffixes.
 */
function windowsExtensions(pathExt) {
	const configured = (typeof pathExt === "string" && pathExt.length > 0 ? pathExt : ".COM;.EXE;.BAT;.CMD")
		.split(";")
		.map((extension) => extension.trim())
		.filter((extension) => extension.length > 0);
	return [...configured, ""];
}

/**
 * Find the CLI on PATH.
 * @param {object} [options] - detection inputs.
 * @param {NodeJS.ProcessEnv} [options.env] - environment to read.
 * @param {(path: string) => boolean} [options.exists] - file probe, injected for tests.
 * @param {NodeJS.Platform} [options.platform] - platform to probe for.
 * @returns {{ path: string } | undefined} the executable, when one exists.
 */
export function findOpenspec({ env = process.env, exists = isFile, platform = process.platform } = {}) {
	const pathValue = env.PATH ?? env.Path ?? "";
	const separator = platform === "win32" ? ";" : ":";
	const directories = String(pathValue).split(separator).filter((entry) => entry.length > 0);
	const extensions = platform === "win32" ? windowsExtensions(env.PATHEXT) : [""];
	for (const directory of directories) {
		for (const extension of extensions) {
			const candidate = join(directory, `openspec${extension}`);
			if (exists(candidate)) return { path: candidate };
		}
	}
	return undefined;
}
