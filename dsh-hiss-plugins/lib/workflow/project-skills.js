/**
 * Deterministic project-level skill cleanup for the unified workflow. DSH project
 * skills outrank plugin runtime skills, so known Superpowers and OpenSpec-generated
 * skill entries are moved intact into a non-scanned project backup directory.
 * Only direct entries of the two DSH project skill roots are touched.
 * @module dsh-hiss-plugins/workflow/project-skills
 */
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { projectRootOf } from "../setup/plan.js";

/** Known upstream Superpowers skill names, including the three retained-only helpers. */
export const SUPERPOWERS_SKILL_NAMES = new Set([
	"brainstorming",
	"diagnosing-superpowers",
	"dispatching-parallel-agents",
	"executing-plans",
	"finishing-a-development-branch",
	"receiving-code-review",
	"requesting-code-review",
	"subagent-driven-development",
	"systematic-debugging",
	"test-driven-development",
	"using-git-worktrees",
	"using-superpowers",
	"verification-before-completion",
	"writing-plans",
	"writing-skills",
]);

/** Project skill directories scanned by the DSH filesystem provider. */
export const PROJECT_SKILL_ROOTS = [".agents/skills", ".dsh/skills"];

/** Whether a project-level skill name belongs to either superseded framework. */
export function isManagedProjectSkill(name) {
	return name === "hiss-workflow" || SUPERPOWERS_SKILL_NAMES.has(name) || /^openspec(?:-|$)/u.test(name);
}

function stampOf(date) {
	return date.toISOString().replace(/[:.]/gu, "-");
}

function safeTimestamp(value) {
	const cleaned = String(value).replace(/[<>:"/\\|?*]/gu, "-");
	if (cleaned.length === 0) throw new Error("migration timestamp must not be empty");
	return cleaned;
}

function usableEntry(full, entry) {
	if (entry.isFile()) return true;
	try {
		const stat = entry.isSymbolicLink() ? statSync(full) : null;
		if (stat?.isFile()) return true;
		return existsSync(join(full, "SKILL.md"));
	} catch {
		return false;
	}
}

/** Collect matching direct entries without following nested trees. */
function candidates(root) {
	const found = [];
	for (const relativeRoot of PROJECT_SKILL_ROOTS) {
		const directory = join(root, ...relativeRoot.split("/"));
		let entries;
		try {
			if (!lstatSync(directory).isDirectory()) continue;
			entries = readdirSync(directory, { withFileTypes: true });
		} catch {
			continue;
		}
		for (const entry of entries) {
			const flat = entry.name.endsWith(".md") ? entry.name.slice(0, -3) : null;
			const name = flat ?? entry.name;
			if (!isManagedProjectSkill(name) || flat === null && !entry.isDirectory() && !entry.isSymbolicLink()) continue;
			const from = join(directory, entry.name);
			if (!usableEntry(from, entry)) continue;
			found.push({ name, relative: join(...relativeRoot.split("/"), entry.name), from });
		}
	}
	return found.sort((left, right) => left.relative.localeCompare(right.relative));
}

function moveEntry(from, to) {
	mkdirSync(dirname(to), { recursive: true });
	try {
		renameSync(from, to);
	} catch (error) {
		if (error?.code !== "EXDEV") throw error;
		cpSync(from, to, { recursive: true, force: false, errorOnExist: true });
		rmSync(from, { recursive: true, force: true });
	}
}

/**
 * Move known project-level skill entries into a unique backup directory.
 * @param {string} root project root.
 * @param {{ timestamp?: string, now?: () => Date }} [options] deterministic time for tests.
 * @returns {{ backupDir: string | null, moved: {name: string, from: string, to: string}[], errors: {name: string, from: string, message: string}[] }}
 */
export function migrateProjectSkills(root, options = {}) {
	const entries = candidates(root);
	if (entries.length === 0) return { backupDir: null, moved: [], errors: [] };
	const timestamp = safeTimestamp(options.timestamp ?? stampOf((options.now ?? (() => new Date()))()));
	const base = join(root, ".dsh-hiss-plugins", "migration-backup");
	let backupDir = join(base, timestamp);
	for (let suffix = 2; existsSync(backupDir); suffix += 1) backupDir = join(base, `${timestamp}-${suffix}`);
	const moved = [];
	const errors = [];
	for (const entry of entries) {
		const to = join(backupDir, entry.relative);
		try {
			moveEntry(entry.from, to);
			moved.push({ name: entry.name, from: entry.from, to });
		} catch (error) {
			errors.push({ name: entry.name, from: entry.from, message: error instanceof Error ? error.message : String(error) });
		}
	}
	return { backupDir: moved.length > 0 ? backupDir : null, moved, errors };
}

/** Resolve the project root from a session cwd, then migrate its skill entries. */
export function migrateProjectSkillsForCwd(cwd, options = {}) {
	const root = projectRootOf(cwd);
	return { root, ...migrateProjectSkills(root, options) };
}
