/**
 * Read commands: context, list, list --specs and show.
 * @module dsh-hiss-work/openspec/read
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { OpenspecError, usageError } from "./errors.js";
import { discoverSpecFiles, parseDelta, parseTasks, readSpecFile } from "./markdown.js";
import { paths, planningHome, rootOutput } from "./root.js";
import { loadConfig } from "./yaml.js";

/** Build the context JSON answer. */
export function contextPayload(root) {
	const config = loadConfig(root.path);
	return {
		root: rootOutput(root),
		planningHome: planningHome(root),
		schemaName: config.schema,
		skillsScope: config.skillsScope,
		context: config.context.trim(),
		members: [],
		status: [],
	};
}

function latestModified(directory) {
	let latest = 0;
	const walk = (dir) => {
		let entries;
		try {
			entries = readdirSync(dir, { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			const full = join(dir, entry.name);
			try {
				if (entry.isDirectory()) walk(full);
				else latest = Math.max(latest, statSync(full).mtimeMs);
			} catch {
				// Skip entries that disappear while listing.
			}
		}
	};
	walk(directory);
	if (latest === 0) {
		try {
			latest = statSync(directory).mtimeMs;
		} catch {
			latest = Date.now();
		}
	}
	return new Date(latest).toISOString();
}

/** Build the list JSON answer for active changes. */
export function listChangesPayload(root) {
	const { changesDir } = paths(root);
	let entries = [];
	try {
		entries = readdirSync(changesDir, { withFileTypes: true });
	} catch {
		entries = [];
	}
	const changes = entries
		.filter((entry) => entry.isDirectory() && entry.name !== "archive" && !entry.name.startsWith("."))
		.map((entry) => {
			const dir = join(changesDir, entry.name);
			const tasksPath = join(dir, "tasks.md");
			const tasks = existsSync(tasksPath) ? parseTasks(readFileSync(tasksPath, "utf8"), tasksPath) : [];
			const completedTasks = tasks.filter((task) => task.done).length;
			const totalTasks = tasks.length;
			return {
				name: entry.name,
				completedTasks,
				totalTasks,
				lastModified: latestModified(dir),
				status: totalTasks === 0 ? "no-tasks" : completedTasks === totalTasks ? "complete" : "in-progress",
			};
		})
		.sort((a, b) => Date.parse(b.lastModified) - Date.parse(a.lastModified) || a.name.localeCompare(b.name));
	return { changes, root: rootOutput(root) };
}

/** Build the list --specs JSON answer. */
export function listSpecsPayload(root) {
	const specs = discoverSpecFiles(paths(root).specsDir).map(({ id, file }) => {
		let requirementCount = 0;
		try {
			requirementCount = readSpecFile(file).requirements.length;
		} catch {
			requirementCount = 0;
		}
		return { id, requirementCount };
	});
	return { specs, root: rootOutput(root) };
}

function archivedChangePath(root, item) {
	const { archiveDir } = paths(root);
	if (!existsSync(archiveDir)) return null;
	let entries = [];
	try {
		entries = readdirSync(archiveDir, { withFileTypes: true });
	} catch {
		return null;
	}
	for (const entry of entries) {
		if (!entry.isDirectory()) continue;
		if (entry.name === item || entry.name.replace(/^\d{4}-\d{2}-\d{2}-/u, "") === item) {
			return join(archiveDir, entry.name);
		}
	}
	return null;
}

function changeLocation(root, item) {
	const { changesDir } = paths(root);
	const active = join(changesDir, item);
	const dir = existsSync(active) ? active : archivedChangePath(root, item);
	if (!dir) return null;
	try {
		return statSync(dir).isDirectory() ? dir : null;
	} catch {
		return null;
	}
}

function specFile(root, item) {
	const file = join(paths(root).specsDir, ...item.split("/"), "spec.md");
	return existsSync(file) ? file : null;
}

function resolveShowTarget(root, item, requestedType) {
	if (!item) throw usageError("Missing required argument <item>.");
	if (requestedType !== undefined && requestedType !== "change" && requestedType !== "spec") {
		throw usageError(`Unsupported --type "${requestedType}". Use --type change or --type spec.`);
	}
	const change = requestedType === "spec" ? null : changeLocation(root, item);
	const spec = requestedType === "change" ? null : specFile(root, item);
	if (requestedType === "change" && !change) {
		throw new OpenspecError("unknown_item", `Unknown change "${item}".`, "Run `openspec list --json` to see active changes.");
	}
	if (requestedType === "spec" && !spec) {
		throw new OpenspecError("unknown_item", `Unknown spec "${item}".`, "Run `openspec list --specs --json` to see capabilities.");
	}
	if (change && spec) {
		throw new OpenspecError("ambiguous_item", `Item "${item}" is both a change and a spec.`, "Pass --type change or --type spec.");
	}
	if (!change && !spec) {
		throw new OpenspecError(
			"unknown_item",
			`Unknown item "${item}".`,
			"Run `openspec list --json` for changes or `openspec list --specs --json` for specs.",
		);
	}
	return change ? { type: "change", path: change } : { type: "spec", path: spec };
}

function scenarioJson(scenario, noScenarios) {
	return noScenarios ? [] : scenario.scenarios.map((entry) => ({ name: entry.name, rawText: entry.rawText }));
}

function requirementJson(requirement, noScenarios) {
	return {
		name: requirement.name,
		text: requirement.text,
		scenarios: scenarioJson(requirement, noScenarios),
	};
}

function deltaRequirementEntry(requirement, operation, description, noScenarios) {
	const value = requirementJson(requirement, noScenarios);
	return { operation, description, requirement: value, requirements: [value] };
}

function changeDeltas(changeDir, noScenarios) {
	const deltas = [];
	for (const { id, file } of discoverSpecFiles(join(changeDir, "specs"))) {
		const delta = parseDelta(readFileSync(file, "utf8"));
		for (const block of delta.added) {
			deltas.push({ spec: id, ...deltaRequirementEntry(block, "ADDED", `Add requirement: ${block.text}`, noScenarios) });
		}
		for (const block of delta.modified) {
			deltas.push({ spec: id, ...deltaRequirementEntry(block, "MODIFIED", `Modify requirement: ${block.text}`, noScenarios) });
		}
		for (const removed of delta.removed) {
			deltas.push({
				spec: id,
				operation: "REMOVED",
				description: `Remove requirement: ${removed.name}`,
				requirement: { name: removed.name, text: "", scenarios: [] },
				requirements: [{ name: removed.name, text: "", scenarios: [] }],
			});
		}
		for (const renamed of delta.renamed) {
			deltas.push({
				spec: id,
				operation: "RENAMED",
				description: `Rename requirement from "${renamed.from}" to "${renamed.to}"`,
				requirement: { name: `${renamed.from} → ${renamed.to}`, text: "", scenarios: [] },
				requirements: [{ name: `${renamed.from} → ${renamed.to}`, text: "", scenarios: [] }],
			});
		}
	}
	return deltas;
}

/**
 * Build the show JSON answer.
 * @param {{path: string, source: string}} root resolved root.
 * @param {string} item change or capability id.
 * @param {{type?: string, noScenarios?: boolean}} options show options.
 * @returns {object} JSON payload.
 */
export function showPayload(root, item, options = {}) {
	const target = resolveShowTarget(root, item, options.type);
	const noScenarios = Boolean(options.noScenarios);
	if (target.type === "spec") {
		const spec = readSpecFile(target.path);
		return {
			id: item,
			title: item,
			overview: spec.purpose,
			requirementCount: spec.requirements.length,
			requirements: spec.requirements.map((requirement) => requirementJson(requirement, noScenarios)),
			metadata: { version: "1.0.0", format: "openspec" },
			root: rootOutput(root),
		};
	}
	const deltas = changeDeltas(target.path, noScenarios);
	return {
		id: item,
		title: item,
		deltaCount: deltas.length,
		deltas,
		root: rootOutput(root),
	};
}

/** Render the human output for `show`. */
export function showText(root, item, options = {}) {
	const target = resolveShowTarget(root, item, options.type);
	const noScenarios = Boolean(options.noScenarios);
	if (target.type === "spec") {
		const spec = readSpecFile(target.path);
		const lines = [`# ${item} Specification`, "", "## Purpose", "", spec.purpose, "", "## Requirements", ""];
		for (const requirement of spec.requirements) {
			lines.push(`### Requirement: ${requirement.name}`, "", requirement.text, "");
			if (!noScenarios) {
				for (const scenario of requirement.scenarios) {
					lines.push(`#### Scenario: ${scenario.name}`, "", scenario.rawText, "");
				}
			}
		}
		return lines.join("\n").trimEnd() + "\n";
	}
	const proposal = join(target.path, "proposal.md");
	if (existsSync(proposal)) return readFileSync(proposal, "utf8");
	const payload = showPayload(root, item, options);
	return [`Change: ${item}`, `Deltas: ${payload.deltaCount}`, ...payload.deltas.map((delta) => `- ${delta.spec}: ${delta.operation}`)].join("\n") + "\n";
}
