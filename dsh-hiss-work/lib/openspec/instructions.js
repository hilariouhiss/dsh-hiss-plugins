/**
 * Instruction answers for the four spec-driven artifacts plus create, apply and archive.
 * @module dsh-hiss-work/openspec/instructions
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OpenspecError, usageError } from "./errors.js";
import { parseTasks } from "./markdown.js";
import { planningHome, rootOutput } from "./root.js";
import {
	APPLY_INSTRUCTION,
	APPLY_REQUIRES,
	ARCHIVE_INSTRUCTION,
	ARTIFACTS,
	CREATE_INSTRUCTION,
	SCHEMA_NAME,
	artifactById,
} from "./schema.js";
import { artifactStatusMap, artifactSummaries, loadChange, statusPayload } from "./status.js";
import { loadConfig } from "./yaml.js";

function emptyContext(config) {
	return config.context.trim();
}

function changeFields(change, status) {
	return {
		changeName: change.changeName,
		schemaName: status.schemaName,
		changeDir: change.changeDir,
		planningHome: planningHome(change.root),
	};
}

function artifactInstructions(root, name, artifactId) {
	const change = loadChange(root, name);
	const status = statusPayload(change);
	const artifact = artifactById(artifactId);
	const byId = artifactStatusMap(status);
	const dependencies = artifact.requires.map((id) => {
		const dep = artifactById(id);
		const info = byId.get(id);
		const done = info?.status === "done" || info?.status === "skipped";
		return {
			id,
			done,
			path: dep.outputPath,
			description: dep.description,
			...(info?.status === "skipped" ? { skipped: true } : {}),
		};
	});
	const unlocks = ARTIFACTS.filter((candidate) => candidate.requires.includes(artifactId)).map((candidate) => candidate.id);
	const answer = {
		...changeFields(change, status),
		artifactId,
		outputPath: artifact.outputPath,
		resolvedOutputPath: join(change.changeDir, ...artifact.outputPath.split("/")),
		existingOutputPaths: change.existing[artifactId] ?? [],
		description: artifact.description,
		instruction: artifact.instruction,
		context: emptyContext(change.config),
		rules: change.config.rules[artifactId] ?? [],
		template: artifact.template,
		dependencies,
		unlocks,
		root: rootOutput(root),
	};
	if (change.skipped.has(artifactId)) {
		answer.skipped = true;
		answer.warning = "The change declares skip_specs in .openspec.yaml; no spec delta is required.";
	}
	return answer;
}

function createInstructions(root) {
	const config = loadConfig(root.path);
	return {
		artifactId: "create",
		schemaName: SCHEMA_NAME,
		planningHome: planningHome(root),
		context: emptyContext(config),
		rules: [],
		instruction: CREATE_INSTRUCTION,
		artifacts: artifactSummaries(),
		applyRequires: [...APPLY_REQUIRES],
		dependencies: [],
		unlocks: ARTIFACTS.filter((artifact) => artifact.requires.length === 0).map((artifact) => artifact.id),
		root: rootOutput(root),
	};
}

function contextFiles(change) {
	const files = {};
	for (const artifact of ARTIFACTS) {
		const existing = change.existing[artifact.id] ?? [];
		if (existing.length > 0) files[artifact.id] = existing;
	}
	return files;
}

function applyInstructions(root, name) {
	const change = loadChange(root, name);
	const status = statusPayload(change);
	const byId = artifactStatusMap(status);
	const tasksPath = join(change.changeDir, "tasks.md");
	let tasks = [];
	if (change.existing.tasks?.length > 0) tasks = parseTasks(readFileSync(tasksPath, "utf8"), tasksPath);
	const complete = tasks.filter((task) => task.done).length;
	const progress = { total: tasks.length, complete, remaining: tasks.length - complete };
	const missing = APPLY_REQUIRES.filter((id) => {
		const info = byId.get(id);
		return info && info.status !== "done" && info.status !== "skipped";
	});
	let state;
	let instruction;
	if (missing.length > 0) {
		state = "blocked";
		instruction = `Cannot apply this change yet. Missing required artifacts: ${missing.join(", ")}. Run \`openspec instructions ${missing[0]} --change ${name} --json\` and complete it first.`;
	} else if (tasks.length > 0 && progress.remaining === 0) {
		state = "all_done";
		instruction = `All tracked tasks are complete. Review the change and archive it with \`openspec archive ${name} --json\`.`;
	} else {
		state = "ready";
		instruction = APPLY_INSTRUCTION;
	}
	return {
		...changeFields(change, status),
		contextFiles: contextFiles(change),
		progress,
		tasks,
		taskTrackingConfigured: Boolean(byId.get("tasks") && byId.get("tasks").status === "done"),
		state,
		instruction,
		context: emptyContext(change.config),
		operationGuidance: change.config.operations.apply?.guidance ?? [],
		root: rootOutput(root),
	};
}

function archiveInstructions(root, name) {
	const change = loadChange(root, name);
	const status = statusPayload(change);
	const byId = artifactStatusMap(status);
	const tasksInfo = byId.get("tasks");
	const tasksDone = tasksInfo?.status === "done" || tasksInfo?.status === "skipped";
	const tasksPath = join(change.changeDir, "tasks.md");
	const tasks = change.existing.tasks?.length > 0 ? parseTasks(readFileSync(tasksPath, "utf8"), tasksPath) : [];
	const complete = tasks.filter((task) => task.done).length;
	return {
		...changeFields(change, status),
		artifactId: "archive",
		context: emptyContext(change.config),
		rules: [],
		instruction: ARCHIVE_INSTRUCTION,
		dependencies: [
			{
				id: "tasks",
				done: tasksDone,
				path: "tasks.md",
				description: artifactById("tasks").description,
			},
		],
		unlocks: [],
		progress: { total: tasks.length, complete, remaining: tasks.length - complete },
		root: rootOutput(root),
	};
}

/**
 * Answer `openspec instructions <artifact|create|apply|archive>`.
 * @param {{path: string, source: string}} root resolved root.
 * @param {string} artifactId artifact id or create/apply/archive.
 * @param {string | undefined} name change name.
 * @returns {object} JSON payload.
 */
export function instructionsFor(root, artifactId, name) {
	if (!artifactId) throw usageError("Missing required argument <artifact|create|apply|archive>.");
	if (artifactId === "create") return createInstructions(root);
	if (artifactId !== "apply" && artifactId !== "archive" && !artifactById(artifactId)) {
		const valid = [...ARTIFACTS.map((artifact) => artifact.id), "create", "apply", "archive"];
		throw new OpenspecError(
			"unknown_artifact",
			`Artifact "${artifactId}" not found in schema "${SCHEMA_NAME}".`,
			`Use one of: ${valid.join(", ")}.`,
		);
	}
	if (!name) throw usageError(`Missing required option --change <name> for "${artifactId}".`);
	if (artifactId === "apply") return applyInstructions(root, name);
	if (artifactId === "archive") return archiveInstructions(root, name);
	return artifactInstructions(root, name, artifactId);
}
