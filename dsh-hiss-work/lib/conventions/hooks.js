import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { settingsPath } from "../setup/settings.js";

/**
 * Managed git `commit-msg` hook: installs, refreshes and removes only files
 * carrying the plugin marker; foreign hooks and non-git directories are left
 * untouched and every failure is reported as a status instead of thrown.
 *
 * @module dsh-hiss-work/conventions/hooks
 */

/** Second line of every managed hook; identifies files this plugin owns. */
export const HOOK_MARKER = "# dsh-hiss-work managed commit-msg hook";

/** Default validator entry point shipped with the package. */
const DEFAULT_ENTRY_PATH = fileURLToPath(new URL("../../bin/hiss-check.js", import.meta.url));

/**
 * Find the effective git hooks directory for a working directory.
 * Walks up to the nearest ancestor containing a `.git` entry, then asks git
 * so worktrees and `core.hooksPath` are honored. Falls back to `<root>/.git/hooks`.
 * @param {string} cwd - any directory, typically a session working directory.
 * @returns {string | undefined} the hooks directory, or undefined outside git.
 */
export function gitHooksDir(cwd) {
	const start = resolve(cwd);
	let root;
	for (let dir = start; ; dir = dirname(dir)) {
		if (existsSync(join(dir, ".git"))) {
			root = dir;
			break;
		}
		const parent = dirname(dir);
		if (parent === dir) return undefined;
	}
	const run = (args) =>
		execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true }).trim();
	try {
		const absolute = run(["rev-parse", "--path-format=absolute", "--git-path", "hooks"]);
		if (absolute) return absolute;
	} catch {
		// Older git without --path-format falls through to the relative form.
	}
	try {
		const relative = run(["rev-parse", "--git-path", "hooks"]);
		if (relative) return resolve(root, relative);
	} catch {
		// Not a usable git checkout; fall back to the conventional location.
	}
	return join(root, ".git", "hooks");
}

/**
 * Quote one path as a single POSIX shell word.
 * @param {string} value - the path to embed.
 * @returns {string} single-quoted word with forward slashes and escaped quotes.
 */
function shellQuote(value) {
	return `'${String(value).replace(/\\/g, "/").replace(/'/g, "'\\''")}'`;
}

/**
 * Render the managed `commit-msg` hook script with LF endings.
 * @param {{ nodePath?: string, entryPath?: string, settingsPath?: string }} [options] - paths baked into the script.
 * @returns {string} the POSIX sh script.
 */
export function hookScript({ nodePath = process.execPath, entryPath = DEFAULT_ENTRY_PATH, settingsPath: settingsFile = settingsPath(homedir()) } = {}) {
	return [
		"#!/bin/sh",
		HOOK_MARKER,
		"export ELECTRON_RUN_AS_NODE=1",
		`exec ${shellQuote(nodePath)} ${shellQuote(entryPath)} commit-msg "$1" --settings ${shellQuote(settingsFile)}`,
		"",
	].join("\n");
}

/**
 * Convert an unknown thrown value into a readable message.
 * @param {unknown} error - the caught value.
 * @returns {string} the message.
 */
function errorMessage(error) {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Make a file owner-executable where the platform supports it.
 * @param {string} path - the file to chmod.
 */
function makeExecutable(path) {
	if (process.platform !== "win32") chmodSync(path, 0o755);
}

/**
 * Install or refresh the managed `commit-msg` hook for the repository containing `cwd`.
 * @param {string} cwd - a directory inside the git working tree.
 * @param {{ nodePath?: string, entryPath?: string, settingsPath?: string }} [options] - paths baked into the script.
 * @returns {{ status: "not-git" | "foreign" | "installed" | "updated" | "unchanged" | "failed", path?: string, message?: string }} the outcome.
 */
export function installCommitMsgHook(cwd, options = {}) {
	let path;
	let temp;
	try {
		const hooksDir = gitHooksDir(cwd);
		if (hooksDir === undefined) return { status: "not-git" };
		path = join(hooksDir, "commit-msg");
		let existing;
		try {
			existing = readFileSync(path, "utf8");
		} catch (error) {
			if (error?.code !== "ENOENT") return { status: "failed", path, message: errorMessage(error) };
		}
		if (existing !== undefined && !existing.includes(HOOK_MARKER)) {
			return { status: "foreign", path, message: "commit-msg hook exists and is not managed by dsh-hiss-work" };
		}
		const script = hookScript(options);
		if (existing === script) {
			try {
				makeExecutable(path);
			} catch {
				// The content is already current; a mode bit is best effort.
			}
			return { status: "unchanged", path };
		}
		mkdirSync(hooksDir, { recursive: true });
		temp = `${path}.${process.pid}.${Date.now()}.tmp`;
		writeFileSync(temp, script, { encoding: "utf8", mode: 0o755 });
		makeExecutable(temp);
		renameSync(temp, path);
		temp = undefined;
		return { status: existing === undefined ? "installed" : "updated", path };
	} catch (error) {
		if (temp !== undefined) {
			try {
				rmSync(temp, { force: true });
			} catch {
				// Cleanup of the temp sibling is best effort.
			}
		}
		return { status: "failed", ...(path === undefined ? {} : { path }), message: errorMessage(error) };
	}
}

/**
 * Remove the managed `commit-msg` hook for the repository containing `cwd`.
 * A file without the marker is never deleted.
 * @param {string} cwd - a directory inside the git working tree.
 * @param {{ nodePath?: string, entryPath?: string, settingsPath?: string }} [_options] - accepted for symmetry with the installer.
 * @returns {{ status: "not-git" | "absent" | "foreign" | "removed" | "failed", path?: string, message?: string }} the outcome.
 */
export function removeCommitMsgHook(cwd, _options = {}) {
	let path;
	try {
		const hooksDir = gitHooksDir(cwd);
		if (hooksDir === undefined) return { status: "not-git" };
		path = join(hooksDir, "commit-msg");
		let existing;
		try {
			existing = readFileSync(path, "utf8");
		} catch (error) {
			if (error?.code === "ENOENT") return { status: "absent", path };
			return { status: "failed", path, message: errorMessage(error) };
		}
		if (!existing.includes(HOOK_MARKER)) {
			return { status: "foreign", path, message: "commit-msg hook is not managed by dsh-hiss-work" };
		}
		unlinkSync(path);
		return { status: "removed", path };
	} catch (error) {
		return { status: "failed", ...(path === undefined ? {} : { path }), message: errorMessage(error) };
	}
}
