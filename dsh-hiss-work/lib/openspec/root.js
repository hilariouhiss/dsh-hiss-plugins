/**
 * Root resolution and path helpers. Resolution never creates a root.
 * @module dsh-hiss-work/openspec/root
 */
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { OpenspecError } from "./errors.js";
import { SCHEMA_NAME } from "./yaml.js";

/**
 * Find the nearest ancestor directory that contains `openspec/`.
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
		const candidate = join(directory, "openspec");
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
		throw new OpenspecError(
			"no_openspec_root",
			`No OpenSpec root found from ${resolve(cwd)}.`,
			"Run `openspec init` in the project root to create one.",
		);
	}
	return root;
}

/** Standard directories under a resolved root. */
export function paths(root) {
	const openspecDir = join(root.path, "openspec");
	const changesDir = join(openspecDir, "changes");
	const specsDir = join(openspecDir, "specs");
	const archiveDir = join(changesDir, "archive");
	return { openspecDir, changesDir, specsDir, archiveDir };
}

/** The planningHome JSON object. */
export function planningHome(root) {
	return {
		kind: "repo",
		root: root.path,
		changesDir: join(root.path, "openspec", "changes"),
		defaultSchema: SCHEMA_NAME,
	};
}

/** The root JSON object used by read answers. */
export function rootOutput(root) {
	return { path: root.path, source: root.source };
}
