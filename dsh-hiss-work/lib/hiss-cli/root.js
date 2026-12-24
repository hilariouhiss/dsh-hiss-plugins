/**
 * Root resolution and path helpers. Resolution never creates a root.
 * @module dsh-hiss-work/hiss-cli/root
 */
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { HissCliError } from "./errors.js";
import { SCHEMA_NAME } from "./yaml.js";

/**
 * Find the nearest ancestor directory that contains `.hiss/`.
 * @param {string} [cwd] starting directory.
 * @returns {{path: string, source: "nearest"} | null} the root, or null.
 */
export function resolveRoot(cwd = process.cwd()) {
	let directory = resolve(cwd);
	try {
		if (!statSync(directory).isDirectory()) directory = dirname(directory);
	} catch {
		// A missing path still searches from its nearest existing ancestor.
	}
	while (true) {
		const candidate = join(directory, ".hiss");
		try {
			if (existsSync(candidate) && statSync(candidate).isDirectory()) return { path: directory, source: "nearest" };
		} catch {
			// Unreadable candidates are treated as absent.
		}
		const parent = dirname(directory);
		if (parent === directory) return null;
		directory = parent;
	}
}

/**
 * Resolve a root or throw a machine-readable no-root error.
 * @param {string} [cwd] starting directory.
 * @returns {{path: string, source: "nearest"}} the root.
 */
export function requireRoot(cwd = process.cwd()) {
	const root = resolveRoot(cwd);
	if (!root) {
		throw new HissCliError(
			"no_hiss_root",
			`No .hiss root found from ${resolve(cwd)}.`,
			"Run `hiss-cli init` in the project root to create one.",
		);
	}
	return root;
}

/** Standard directories under a resolved root. */
export function paths(root) {
	const hissDir = join(root.path, ".hiss");
	const changesDir = join(hissDir, "changes");
	const specsDir = join(hissDir, "specs");
	const archiveDir = join(changesDir, "archive");
	return { hissDir, changesDir, specsDir, archiveDir };
}

/** Whether a directory entry names an active change directory. */
export function isActiveChangeEntry(entry) {
	return entry.isDirectory() && entry.name !== "archive" && !entry.name.startsWith(".");
}

/** The planningHome JSON object. */
export function planningHome(root) {
	return {
		kind: "repo",
		root: root.path,
		changesDir: join(root.path, ".hiss", "changes"),
		defaultSchema: SCHEMA_NAME,
	};
}

/** The root JSON object used by read answers. */
export function rootOutput(root) {
	return { path: root.path, source: root.source };
}
