/**
 * Write commands: init, new change, sync specs and archive.
 * Archive and sync share the same in-memory delta merge.
 * @module dsh-hiss-work/hiss-cli/write
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { HissCliError, usageError } from "./errors.js";
import {
	buildSpecSkeleton,
	discoverSpecFiles,
	normalizeName,
	parseDelta,
	parseSpec,
	renderSpec,
} from "./markdown.js";
import { paths, rootOutput } from "./root.js";
import { loadChangeMeta, loadConfig } from "./yaml.js";

/** Today's local date as YYYY-MM-DD. */
export function localDate(date = new Date()) {
	const pad = (value) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Initialize a .hiss root at path. Never overwrites existing config or .gitignore.
 * @param {string} cwd working directory.
 * @param {{path?: string}} options init options.
 * @returns {object} JSON payload.
 */
export function initCommand(cwd, options = {}) {
	const target = options.path ? resolve(cwd, options.path) : resolve(cwd);
	const hissDir = join(target, ".hiss");
	const configFile = join(hissDir, "config.yaml");
	const gitignoreFile = join(hissDir, ".gitignore");
	if (existsSync(configFile)) {
		return {
			root: { path: target, source: "nearest" },
			initialized: false,
			alreadyInitialized: true,
			created: [],
		};
	}
	const created = [];
	for (const directory of [hissDir, join(hissDir, "specs"), join(hissDir, "changes"), join(hissDir, "changes", "archive")]) {
		if (!existsSync(directory)) {
			mkdirSync(directory, { recursive: true });
		}
	}
	writeFileSync(configFile, "schema: spec-driven\nskillsScope: project\n", "utf8");
	created.push(".hiss/config.yaml");
	if (!existsSync(gitignoreFile)) {
		writeFileSync(gitignoreFile, "*\n", "utf8");
		created.push(".hiss/.gitignore");
	}
	return {
		root: { path: target, source: "nearest" },
		initialized: true,
		alreadyInitialized: false,
		created,
	};
}

function validChangeName(name) {
	if (typeof name !== "string" || name.length === 0) return false;
	if (name.trim() !== name) return false;
	if (name === "." || name === ".." || name.startsWith(".")) return false;
	if (name === "archive") return false;
	if (/[\\/\0]/u.test(name)) return false;
	if (name.includes("..")) return false;
	return true;
}

/**
 * Scaffold a new change directory with only .hiss.yaml.
 * @param {{path: string, source: string}} root resolved root.
 * @param {string} name change name.
 * @param {{schema?: string}} options options.
 * @returns {object} JSON payload.
 */
export function newChangeCommand(root, name, options = {}) {
	if (!validChangeName(name)) {
		throw new HissCliError(
			"invalid_change_name",
			`Invalid change name "${String(name)}".`,
			"Use a non-empty folder-style name without path separators, dots-only segments or the reserved name archive.",
		);
	}
	const config = loadConfig(root.path);
	const schema = options.schema ?? config.schema ?? "spec-driven";
	if (schema !== "spec-driven") {
		throw new HissCliError("unsupported_schema", `Unsupported schema "${schema}".`, "Use schema: spec-driven.");
	}
	const { changesDir } = paths(root);
	const changeDir = join(changesDir, name);
	if (existsSync(changeDir)) {
		throw new HissCliError(
			"change_exists",
			`Change "${name}" already exists at ${changeDir}.`,
			"Choose a different name or continue the existing change.",
		);
	}
	mkdirSync(changeDir, { recursive: true });
	const metadataPath = join(changeDir, ".hiss.yaml");
	writeFileSync(metadataPath, `schema: ${schema}\ncreated: ${localDate()}\n`, "utf8");
	return {
		change: { id: name, path: changeDir, metadataPath, schema },
		root: rootOutput(root),
	};
}

function emptyCounts() {
	return { added: 0, modified: 0, removed: 0, renamed: 0 };
}

function invalidDelta(file, message) {
	return new HissCliError(
		"invalid_delta",
		`${file}: ${message}`,
		"Run `hiss-cli validate <change-name>` and fix the delta before syncing.",
	);
}

function findBlock(blocks, name) {
	const target = normalizeName(name);
	return blocks.findIndex((block) => normalizeName(block.name) === target);
}

function mergeOneDelta(root, meta, deltaFile) {
	const { id, file } = deltaFile;
	const display = `.hiss/changes/${meta.changeName}/specs/${id}/spec.md`;
	const delta = parseDelta(readFileSync(file, "utf8"));
	if (delta.unknownSections.length > 0) {
		const unknown = delta.unknownSections[0];
		throw invalidDelta(display, `unsupported delta section header "## ${unknown.title}" at line ${unknown.line}.`);
	}
	if (delta.unpairedRenames.length > 0) {
		const unpaired = delta.unpairedRenames[0];
		const missing = unpaired.side === "FROM" ? "TO" : "FROM";
		throw invalidDelta(display, `RENAMED entry for "${unpaired.name}" at line ${unpaired.line} has no matching ${missing}: line.`);
	}
	if (delta.badHeadings.length > 0) {
		const bad = delta.badHeadings[0];
		throw invalidDelta(display, `requirement heading must be "### Requirement: <name>" (found "${bad.heading}" at line ${bad.line}).`);
	}
	if (!delta.hasOperations) {
		throw invalidDelta(display, "delta has no requirement operations (ADDED, MODIFIED, REMOVED or RENAMED).");
	}
	const { specsDir } = paths(root);
	const targetFile = join(specsDir, ...id.split("/"), "spec.md");
	const exists = existsSync(targetFile);
	const counts = emptyCounts();
	if (!exists) {
		if (delta.modified.length > 0 || delta.renamed.length > 0) {
			throw new HissCliError(
				"merge_failed",
				`${display}: target spec does not exist; only ADDED requirements are allowed for a new capability.`,
				`Create .hiss/specs/${id}/spec.md first or use ADDED.`,
			);
		}
		if (delta.added.length === 0) {
			throw new HissCliError(
				"merge_failed",
				`Spec "${id}" must have at least one requirement; cannot create it from REMOVED requirements only.`,
				"Add an ADDED requirement or do not ship this delta.",
			);
		}
		const blocks = delta.added.map((block) => ({ name: block.name, raw: block.raw.trimEnd() }));
		counts.added = blocks.length;
		return {
			capability: id,
			action: "created",
			counts,
			file: targetFile,
			content: buildSpecSkeleton(id, delta.purpose ?? "", blocks),
		};
	}
	const originalSource = readFileSync(targetFile, "utf8");
	const spec = parseSpec(originalSource);
	let blocks = spec.requirements.map((requirement) => ({ name: requirement.name, raw: requirement.raw.trimEnd() }));

	for (const rename of delta.renamed) {
		const from = normalizeName(rename.from);
		const to = normalizeName(rename.to);
		if (from === to) continue;
		const index = findBlock(blocks, from);
		if (index === -1) {
			if (findBlock(blocks, to) !== -1) continue;
			throw new HissCliError(
				"merge_failed",
				`${display}: RENAMED failed for header "### Requirement: ${rename.from}" - source not found in ${id}.`,
				"Match the FROM header to an existing requirement.",
			);
		}
		if (findBlock(blocks, to) !== -1) {
			throw new HissCliError(
				"merge_failed",
				`${display}: RENAMED failed for header "### Requirement: ${rename.to}" - target already exists in ${id}.`,
				"Choose a distinct target requirement name.",
			);
		}
		const lines = blocks[index].raw.split("\n");
		lines[0] = `### Requirement: ${to}`;
		blocks[index] = { name: to, raw: lines.join("\n").trimEnd() };
		counts.renamed++;
	}

	for (const removed of delta.removed) {
		const index = findBlock(blocks, removed.name);
		if (index === -1) continue;
		blocks.splice(index, 1);
		counts.removed++;
	}

	for (const modified of delta.modified) {
		const index = findBlock(blocks, modified.name);
		if (index === -1) {
			throw new HissCliError(
				"merge_failed",
				`${display}: MODIFIED failed for header "### Requirement: ${modified.name}" - not found in ${id}.`,
				"Match the MODIFIED header to an existing requirement, or use ADDED for a new one.",
			);
		}
		const raw = modified.raw.trimEnd();
		if (blocks[index].raw.trimEnd() !== raw) {
			blocks[index] = { name: normalizeName(modified.name), raw };
			counts.modified++;
		}
	}

	for (const added of delta.added) {
		const index = findBlock(blocks, added.name);
		if (index !== -1) {
			if (blocks[index].raw.trimEnd() === added.raw.trimEnd()) continue;
			throw new HissCliError(
				"merge_failed",
				`${display}: ADDED failed for header "### Requirement: ${added.name}" - already exists in ${id}.`,
				"Use MODIFIED to change an existing requirement or choose a distinct name.",
			);
		}
		blocks.push({ name: normalizeName(added.name), raw: added.raw.trimEnd() });
		counts.added++;
	}

	if (blocks.length === 0) {
		const retirable = meta.retire_capabilities === true && !spec.hasOtherAuthoredContent;
		if (!retirable) {
			throw new HissCliError(
				"merge_failed",
				`Spec "${id}" must have at least one requirement; set retire_capabilities: true in .hiss.yaml and remove other authored content to retire the capability.`,
				"Restore a requirement or declare retire_capabilities: true for a capability with no other authored content.",
			);
		}
		return { capability: id, action: "retired", counts, file: targetFile, content: null };
	}
	return {
		capability: id,
		action: "updated",
		counts,
		file: targetFile,
		content: renderSpec(spec, blocks, originalSource),
	};
}

function sumCounts(results) {
	const totals = emptyCounts();
	for (const result of results) {
		for (const key of Object.keys(totals)) totals[key] += result.counts[key];
	}
	return totals;
}

function countOps(counts) {
	return counts.added + counts.modified + counts.removed + counts.renamed;
}

/** Compute every delta merge for a change without writing anything. */
function mergeChange(root, name) {
	const { changesDir } = paths(root);
	const changeDir = join(changesDir, name);
	if (!existsSync(changeDir)) {
		throw new HissCliError("unknown_change", `Change "${name}" does not exist under ${changesDir}.`, "Run `hiss-cli list --json` to see active changes.");
	}
	const meta = loadChangeMeta(root.path, name);
	const deltaFiles = discoverSpecFiles(join(changeDir, "specs"));
	const results = deltaFiles.map((deltaFile) => mergeOneDelta(root, { ...meta, changeName: name }, deltaFile));
	const totals = sumCounts(results);
	const specsUpdated = results.some((result) => result.action === "created" || result.action === "retired" || countOps(result.counts) > 0);
	return { results, totals, specsUpdated };
}

function pruneEmptySpecDirs(file, specsDir) {
	const rootDir = resolve(specsDir);
	let directory = dirname(resolve(file));
	while (directory.startsWith(rootDir + sep)) {
		try {
			if (readdirSync(directory).length > 0) break;
			rmdirSync(directory);
		} catch {
			break;
		}
		directory = dirname(directory);
	}
}

function writeMerges(root, results) {
	const { specsDir } = paths(root);
	for (const result of results) {
		if (result.action === "retired") {
			rmSync(result.file, { force: true });
			pruneEmptySpecDirs(result.file, specsDir);
		} else if (result.action === "created" || countOps(result.counts) > 0) {
			mkdirSync(dirname(result.file), { recursive: true });
			writeFileSync(result.file, result.content, "utf8");
		}
	}
}

function activeChangeNames(root) {
	const { changesDir } = paths(root);
	if (!existsSync(changesDir)) return [];
	return readdirSync(changesDir, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && entry.name !== "archive" && !entry.name.startsWith("."))
		.map((entry) => entry.name)
		.sort();
}

function resolveChangeName(root, name) {
	if (name) return name;
	const names = activeChangeNames(root);
	if (names.length === 1) return names[0];
	if (names.length === 0) {
		throw new HissCliError("no_changes", "No active changes to sync.", "Create one with `hiss-cli new change <name>`.");
	}
	throw new HissCliError(
		"change_required",
		`Multiple active changes exist: ${names.join(", ")}.`,
		"Pass --change <name> (or the change name) to `hiss-cli sync specs`.",
	);
}

/**
 * Merge a change's deltas into main specs without moving the change.
 * @param {{path: string, source: string}} root resolved root.
 * @param {string | undefined} name change name.
 * @returns {object} JSON payload.
 */
export function syncSpecsCommand(root, name) {
	const changeName = resolveChangeName(root, name);
	const { results, totals, specsUpdated } = mergeChange(root, changeName);
	writeMerges(root, results);
	return {
		change: changeName,
		specs: results.map((result) => ({ capability: result.capability, action: result.action, counts: result.counts })),
		totals,
		specsUpdated,
		root: rootOutput(root),
	};
}

/**
 * Render human text for sync specs.
 * @param {object} payload sync JSON payload.
 * @returns {string} text.
 */
export function syncText(payload) {
	const lines = [`Synced change '${payload.change}':`];
	for (const spec of payload.specs) {
		lines.push(`  ${spec.capability}: ${spec.action} (+${spec.counts.added} ~${spec.counts.modified} -${spec.counts.removed} ->${spec.counts.renamed})`);
	}
	if (payload.specs.length === 0) lines.push("  no delta specs");
	return lines.join("\n") + "\n";
}

function moveDirectory(from, to) {
	try {
		renameSync(from, to);
	} catch (error) {
		if (error && (error.code === "EXDEV" || error.code === "EPERM" || error.code === "EACCES")) {
			cpSync(from, to, { recursive: true });
			rmSync(from, { recursive: true, force: true });
		} else {
			throw error;
		}
	}
}

/**
 * Archive a change: merge its deltas, then move it under changes/archive/<date>-<name>.
 * @param {{path: string, source: string}} root resolved root.
 * @param {string} name change name.
 * @param {{skipSpecs?: boolean}} options archive options.
 * @returns {object} JSON payload.
 */
export function archiveCommand(root, name, options = {}) {
	if (!name) throw usageError("Missing required argument <change-name>.");
	const { changesDir, archiveDir } = paths(root);
	const changeDir = join(changesDir, name);
	if (!existsSync(changeDir) || !statSync(changeDir).isDirectory()) {
		throw new HissCliError("unknown_change", `Change "${name}" does not exist under ${changesDir}.`, "Run `hiss-cli list --json` to see active changes.");
	}
	const archivedAs = /^\d{4}-\d{2}-\d{2}-/u.test(name) ? name : `${localDate()}-${name}`;
	const destination = join(archiveDir, archivedAs);
	if (existsSync(destination)) {
		throw new HissCliError(
			"archive_target_exists",
			`Archive target already exists: ${destination}.`,
			"Remove the existing archive or rename the change before archiving.",
		);
	}
	let results = [];
	let totals = emptyCounts();
	let specsUpdated = false;
	if (!options.skipSpecs) {
		const merged = mergeChange(root, name);
		results = merged.results;
		totals = merged.totals;
		specsUpdated = merged.specsUpdated;
		writeMerges(root, results);
	}
	mkdirSync(archiveDir, { recursive: true });
	moveDirectory(changeDir, destination);
	return {
		archive: {
			change: name,
			archivedAs,
			path: destination,
			specsUpdated,
			totals,
			specs: results.map((result) => ({ capability: result.capability, action: result.action, counts: result.counts })),
		},
		root: rootOutput(root),
	};
}

/**
 * Render human text for archive.
 * @param {object} payload archive JSON payload.
 * @returns {string} text.
 */
export function archiveText(payload) {
	const archive = payload.archive;
	const lines = [`Archived change '${archive.change}' as '${archive.archivedAs}'.`];
	if (archive.specs.length > 0) {
		lines.push(`Specs updated: ${archive.specs.map((spec) => spec.capability).join(", ")}`);
	}
	return lines.join("\n") + "\n";
}
