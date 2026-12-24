import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * Deterministic repository fingerprint for AGENTS.md maintenance.
 *
 * The digest covers the top-level layout and the bytes of every manifest up to
 * three directory levels below the root. It never covers AGENTS.md content,
 * environment files, timestamps, dependency trees or build output.
 *
 * @module dsh-hiss-work/agents-md/fingerprint
 */

/** Bump when the fingerprint's inputs or byte layout change. */
export const AGENTS_MD_FINGERPRINT_VERSION = 1;

/** File names whose bytes are part of the repository fingerprint. */
export const MANIFEST_NAMES = new Set([
	"package.json",
	"pnpm-workspace.yaml",
	"pyproject.toml",
	"Cargo.toml",
	"go.mod",
	"Makefile",
	"justfile",
	"Taskfile.yml",
	"Taskfile.yaml",
	"composer.json",
	"Gemfile",
]);

/** Directory names that are neither listed at the root nor descended into. */
export const IGNORED_DIRS = new Set([
	".git",
	"node_modules",
	".hiss",
	".dsh-hiss-work",
	".codegraph",
	".superpowers",
	".pnpm-store",
	"dist",
	"build",
	"out",
	"coverage",
	".next",
	".nuxt",
	".venv",
	"venv",
	"__pycache__",
	".cache",
	".idea",
	".vscode",
]);

/** How many directory levels below the root still contribute manifests. */
const MAX_MANIFEST_DEPTH = 3;

/**
 * Whether a top-level entry name is excluded from the layout list.
 * @param {string} name - one root entry name.
 * @returns {boolean} true for ignored directory names, AGENTS.md and env files.
 */
function isIgnoredEntryName(name) {
	return IGNORED_DIRS.has(name)
		|| name === "AGENTS.md"
		|| name === ".env"
		|| name.startsWith(".env.")
		|| name.endsWith(".env");
}

/**
 * Collect manifest files under one directory tree.
 * @param {string} root - the project root.
 * @param {string} dir - the directory being read.
 * @param {number} depth - directory levels below the root.
 * @param {Array<{ path: string, bytes: Buffer }>} found - accumulator.
 * @returns {void}
 */
function collectManifests(root, dir, depth, found) {
	const entries = readdirSync(dir, { withFileTypes: true });
	for (const entry of entries) {
		if (!entry.isFile() || !MANIFEST_NAMES.has(entry.name)) continue;
		const absolute = join(dir, entry.name);
		found.push({
			path: relative(root, absolute).split(sep).join("/"),
			bytes: readFileSync(absolute),
		});
	}
	if (depth >= MAX_MANIFEST_DEPTH) return;
	for (const entry of entries) {
		if (!entry.isDirectory() || IGNORED_DIRS.has(entry.name)) continue;
		collectManifests(root, join(dir, entry.name), depth + 1, found);
	}
}

/**
 * Compute the repository fingerprint.
 *
 * The digest is SHA-256 over `v<VERSION>`, then `\n` + each sorted root entry
 * name, then `\n` + relative manifest path + `\0` + file bytes for each
 * manifest sorted by relative path. Unreadable paths throw to the caller.
 *
 * @param {string} root - the absolute project root.
 * @returns {string} the 64-character lowercase SHA-256 hex digest.
 */
export function fingerprintOf(root) {
	const names = readdirSync(root).filter((name) => !isIgnoredEntryName(name)).sort();
	const manifests = [];
	collectManifests(root, root, 0, manifests);
	manifests.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
	const hash = createHash("sha256");
	hash.update(`v${AGENTS_MD_FINGERPRINT_VERSION}`);
	for (const name of names) {
		hash.update("\n");
		hash.update(name);
	}
	for (const manifest of manifests) {
		hash.update("\n");
		hash.update(manifest.path);
		hash.update("\0");
		hash.update(manifest.bytes);
	}
	return hash.digest("hex");
}

/**
 * Hash one file's bytes, or report that it is absent.
 * @param {string} path - the file to hash.
 * @returns {string | null} the SHA-256 hex digest, or null when the file does not exist.
 */
export function agentsFileHash(path) {
	try {
		return createHash("sha256").update(readFileSync(path)).digest("hex");
	} catch (error) {
		if (error?.code === "ENOENT") return null;
		throw error;
	}
}
