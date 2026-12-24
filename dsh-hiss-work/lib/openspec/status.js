/**
 * Change loading and the spec-driven artifact status graph.
 * @module dsh-hiss-work/openspec/status
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { OpenspecError, usageError } from "./errors.js";
import { discoverSpecFiles } from "./markdown.js";
import { paths, planningHome } from "./root.js";
import { APPLY_REQUIRES, ARTIFACTS, SCHEMA_NAME } from "./schema.js";
import { loadChangeMeta, loadConfig } from "./yaml.js";

/**
 * Locate a change directory and reject unknown names.
 * @param {{path: string, source: string}} root resolved root.
 * @param {string} name change name.
 * @returns {string} absolute change directory.
 */
export function changeDirOrThrow(root, name) {
	if (!name) throw usageError("Missing required option --change <name>.");
	const dir = join(paths(root).changesDir, name);
	if (!existsSync(dir)) {
		throw new OpenspecError(
			"unknown_change",
			`Change "${name}" does not exist under ${paths(root).changesDir}.`,
			"Run `openspec list --json` to see active changes or `openspec new change <name>` to create one.",
		);
	}
	return dir;
}

/**
 * Load config, metadata and artifact completion for a change.
 * @param {{path: string, source: string}} root resolved root.
 * @param {string} name change name.
 * @returns {object} change context.
 */
export function loadChange(root, name) {
	const config = loadConfig(root.path);
	const changeDir = changeDirOrThrow(root, name);
	const meta = loadChangeMeta(root.path, name);
	const deltaFiles = discoverSpecFiles(join(changeDir, "specs"));
	const existing = {
		proposal: existsSync(join(changeDir, "proposal.md")) ? [join(changeDir, "proposal.md")] : [],
		specs: deltaFiles.map((entry) => entry.file),
		design: existsSync(join(changeDir, "design.md")) ? [join(changeDir, "design.md")] : [],
		tasks: existsSync(join(changeDir, "tasks.md")) ? [join(changeDir, "tasks.md")] : [],
	};
	const completed = new Set();
	const skipped = new Set();
	for (const artifact of ARTIFACTS) {
		if (existing[artifact.id].length > 0) completed.add(artifact.id);
	}
	if (meta.skip_specs && !completed.has("specs")) {
		completed.add("specs");
		skipped.add("specs");
	}
	return { root, config, changeDir, changeName: name, meta, deltaFiles, existing, completed, skipped };
}

/**
 * Build the status JSON answer for a change.
 * @param {object} change loaded change context.
 * @returns {object} status payload without root (caller adds when needed).
 */
export function statusPayload(change) {
	const { root, changeDir, changeName, meta, existing, completed, skipped } = change;
	const artifacts = ARTIFACTS.map((artifact) => {
		const base = {
			id: artifact.id,
			outputPath: artifact.outputPath,
			status: "blocked",
			requires: [...artifact.requires],
			missingDeps: [],
		};
		if (skipped.has(artifact.id)) return { ...base, status: "skipped" };
		if (completed.has(artifact.id)) return { ...base, status: "done" };
		const missingDeps = artifact.requires.filter((dependency) => !completed.has(dependency));
		if (missingDeps.length > 0) return { ...base, status: "blocked", missingDeps };
		return { ...base, status: "ready" };
	});
	const artifactPaths = {};
	for (const artifact of ARTIFACTS) {
		artifactPaths[artifact.id] = {
			outputPath: artifact.outputPath,
			resolvedOutputPath: join(changeDir, ...artifact.outputPath.split("/")),
			existingOutputPaths: existing[artifact.id],
		};
	}
	const allDone = ARTIFACTS.every((artifact) => completed.has(artifact.id));
	const nextStep = allDone
		? `Run \`openspec instructions apply --change "${changeName}" --json\` to inspect implementation progress.`
		: `Run \`openspec instructions <artifact> --change "${changeName}" --json\` for the next ready artifact.`;
	return {
		changeName,
		schemaName: meta.schema ?? SCHEMA_NAME,
		planningHome: planningHome(root),
		changeRoot: changeDir,
		artifactPaths,
		isPlanningComplete: allDone,
		isComplete: allDone,
		applyRequires: [...APPLY_REQUIRES],
		nextSteps: [nextStep],
		artifacts,
	};
}

/**
 * Shared artifact list for instruction answers.
 * @returns {{id: string, outputPath: string, description: string, requires: string[]}[]} artifact metadata.
 */
export function artifactSummaries() {
	return ARTIFACTS.map(({ id, outputPath, description, requires }) => ({ id, outputPath, description, requires }));
}

/**
 * Build an artifact's completion lookup from a status payload.
 * @param {object} status status payload.
 * @returns {Map<string, object>} artifacts by id.
 */
export function artifactStatusMap(status) {
	return new Map(status.artifacts.map((artifact) => [artifact.id, artifact]));
}
