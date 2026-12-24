/**
 * Entry implementation for the first-party OpenSpec CLI: argument parsing,
 * command dispatch, JSON and human output, and machine-readable errors.
 * @module dsh-hiss-work/openspec/cli
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { OpenspecError, USAGE, usageError } from "./errors.js";
import { instructionsFor } from "./instructions.js";
import { contextPayload, listChangesPayload, listSpecsPayload, showPayload, showText } from "./read.js";
import { requireRoot, rootOutput } from "./root.js";
import { loadChange, statusPayload } from "./status.js";
import { validateCommand, validateText } from "./validate.js";
import { archiveCommand, archiveText, initCommand, newChangeCommand, syncSpecsCommand, syncText } from "./write.js";

const VERSION_URL = new URL("../../package.json", import.meta.url);
const PACKAGE_VERSION = JSON.parse(readFileSync(VERSION_URL, "utf8")).version;

const VALUE_OPTIONS = new Set([
	"--change",
	"--type",
	"--schema",
	"--tools",
	"--scope",
	"--language",
	"--profile",
	"--description",
	"--goal",
]);
const BOOLEAN_OPTIONS = new Set([
	"--json",
	"--specs",
	"--no-scenarios",
	"--all",
	"--strict",
	"--yes",
	"-y",
	"--no-validate",
	"--skip-specs",
	"--no-animation",
	"--help",
	"-h",
	"--force",
]);

function parseOptions(tokens) {
	const positionals = [];
	const options = {};
	for (let index = 0; index < tokens.length; index++) {
		const token = tokens[index];
		if (token === "--") {
			positionals.push(...tokens.slice(index + 1));
			break;
		}
		if (token.startsWith("-") && token !== "-") {
			const equals = token.match(/^(--[a-z-]+)=(.*)$/u);
			if (equals && VALUE_OPTIONS.has(equals[1])) {
				options[equals[1].slice(2)] = equals[2];
				continue;
			}
			if (VALUE_OPTIONS.has(token)) {
				const value = tokens[++index];
				if (value === undefined) throw usageError(`Option ${token} requires a value.`);
				options[token.slice(2)] = value;
				continue;
			}
			if (BOOLEAN_OPTIONS.has(token)) {
				const name = token === "-y" ? "yes" : token === "-h" ? "help" : token.slice(2);
				options[name] = true;
				continue;
			}
			throw usageError(`Unknown option "${token}".`);
		}
		positionals.push(token);
	}
	return { positionals, options };
}

function jsonText(payload) {
	return JSON.stringify(payload, null, 2) + "\n";
}

function listChangesText(payload) {
	if (payload.changes.length === 0) return "No active changes.\n";
	const lines = ["Changes:"];
	for (const change of payload.changes) {
		const progress = change.totalTasks === 0 ? "no tasks" : `${change.completedTasks}/${change.totalTasks} tasks`;
		lines.push(`  ${change.name}  ${progress}  ${change.status}  ${change.lastModified}`);
	}
	return lines.join("\n") + "\n";
}

function listSpecsText(payload) {
	if (payload.specs.length === 0) return "No specs found.\n";
	const lines = ["Specs:"];
	for (const spec of payload.specs) lines.push(`  ${spec.id}  requirements ${spec.requirementCount}`);
	return lines.join("\n") + "\n";
}

function statusText(payload) {
	const done = payload.artifacts.filter((artifact) => artifact.status === "done").length;
	const skipped = payload.artifacts.filter((artifact) => artifact.status === "skipped").length;
	const lines = [
		`Change: ${payload.changeName}`,
		`Schema: ${payload.schemaName}`,
		`Change root: ${payload.changeRoot}`,
		`Progress: ${done}/${payload.artifacts.length - skipped} artifacts complete${skipped ? ` (${skipped} skipped)` : ""}`,
		"",
	];
	for (const artifact of payload.artifacts) {
		let line = `- ${artifact.id}: ${artifact.status}`;
		if (artifact.missingDeps.length > 0) line += ` (blocked by: ${artifact.missingDeps.join(", ")})`;
		lines.push(line);
	}
	lines.push("", `Apply requires: ${payload.applyRequires.join(", ")}`);
	return lines.join("\n") + "\n";
}

function instructionsText(payload) {
	const lines = [`## ${payload.artifactId}`, ""];
	if (payload.instruction) lines.push(payload.instruction, "");
	if (payload.template) lines.push("---", "", payload.template);
	return lines.join("\n").trimEnd() + "\n";
}

function contextText(payload) {
	return [`OpenSpec root: ${payload.root.path}`, `Schema: ${payload.schemaName}`, `Planning home: ${payload.planningHome.changesDir}`].join("\n") + "\n";
}

function write(stream, text) {
	stream.write(text);
}

/**
 * Run the CLI.
 * @param {string[]} argv arguments after the script name.
 * @param {{cwd?: string, stdout?: {write: (text: string) => unknown}, stderr?: {write: (text: string) => unknown}}} [io] streams and working directory.
 * @returns {number} process exit code.
 */
export function run(argv, io = {}) {
	const cwd = resolve(io.cwd ?? process.cwd());
	const stdout = io.stdout ?? process.stdout;
	const stderr = io.stderr ?? process.stderr;
	const jsonMode = argv.includes("--json");

	const emit = (payload, text) => {
		write(stdout, jsonMode ? jsonText(payload) : text);
		return 0;
	};

	try {
		if (argv.length === 0) throw usageError("Missing command.");
		const first = argv[0];
		if (first === "--help" || first === "-h" || first === "help") {
			write(stdout, USAGE + "\n");
			return 0;
		}
		if (first === "--version" || first === "-V") {
			if (jsonMode) return emit({ version: PACKAGE_VERSION });
			write(stdout, `${PACKAGE_VERSION}\n`);
			return 0;
		}
		if (argv.slice(1).includes("--help") || argv.slice(1).includes("-h")) {
			write(stdout, USAGE + "\n");
			return 0;
		}
		const { positionals, options } = parseOptions(argv.slice(1));
		switch (first) {
			case "version": {
				if (positionals.length > 0) throw usageError(`version takes no arguments (got "${positionals[0]}").`);
				if (jsonMode) return emit({ version: PACKAGE_VERSION });
				write(stdout, `${PACKAGE_VERSION}\n`);
				return 0;
			}
			case "init": {
				if (positionals.length > 1) throw usageError("init accepts at most one path argument.");
				const payload = initCommand(cwd, { path: positionals[0] });
				return emit(payload, payload.alreadyInitialized ? `OpenSpec is already initialized at ${payload.root.path}.\n` : `Initialized OpenSpec at ${payload.root.path}.\n`);
			}
			case "context": {
				if (positionals.length > 0) throw usageError(`context takes no arguments (got "${positionals[0]}").`);
				const root = requireRoot(cwd);
				const payload = contextPayload(root);
				return emit(payload, contextText(payload));
			}
			case "list": {
				if (positionals.length > 0) throw usageError(`list takes no arguments (got "${positionals[0]}").`);
				const root = requireRoot(cwd);
				if (options.specs) {
					const payload = listSpecsPayload(root);
					return emit(payload, listSpecsText(payload));
				}
				const payload = listChangesPayload(root);
				return emit(payload, listChangesText(payload));
			}
			case "show": {
				if (positionals.length !== 1) throw usageError("show requires exactly one <item> argument.");
				const root = requireRoot(cwd);
				const showOptions = { type: options.type, noScenarios: Boolean(options["no-scenarios"]) };
				if (jsonMode) return emit(showPayload(root, positionals[0], showOptions));
				write(stdout, showText(root, positionals[0], showOptions));
				return 0;
			}
			case "status": {
				if (positionals.length > 0) throw usageError(`status takes no positional arguments (got "${positionals[0]}").`);
				if (!options.change) throw usageError("Missing required option --change <name>.");
				const root = requireRoot(cwd);
				const change = loadChange(root, options.change);
				const payload = { ...statusPayload(change), root: rootOutput(root) };
				return emit(payload, statusText(payload));
			}
			case "instructions": {
				if (positionals.length !== 1) throw usageError("instructions requires exactly one <artifact|create|apply|archive> argument.");
				const root = requireRoot(cwd);
				const payload = instructionsFor(root, positionals[0], options.change);
				return emit(payload, instructionsText(payload));
			}
			case "new": {
				if (positionals[0] !== "change") throw usageError(`Unsupported new command. Use: openspec new change <name>.`);
				if (positionals.length !== 2) throw usageError("new change requires exactly one <name> argument.");
				const root = requireRoot(cwd);
				const payload = newChangeCommand(root, positionals[1], { schema: options.schema });
				return emit(payload, `Created change '${payload.change.id}' at ${payload.change.path}/\nSchema: ${payload.change.schema}\n`);
			}
			case "validate": {
				if (positionals.length > 1) throw usageError("validate accepts at most one item argument.");
				const root = requireRoot(cwd);
				const report = validateCommand(root, {
					item: positionals[0],
					all: Boolean(options.all),
					specs: Boolean(options.specs),
					strict: Boolean(options.strict),
				});
				if (!jsonMode) write(stdout, validateText(report));
				else write(stdout, jsonText(report));
				return report.summary.totals.failed > 0 ? 1 : 0;
			}
			case "archive": {
				if (positionals.length !== 1) throw usageError("archive requires exactly one <change-name> argument.");
				const root = requireRoot(cwd);
				const payload = archiveCommand(root, positionals[0], { skipSpecs: Boolean(options["skip-specs"]) });
				return emit(payload, archiveText(payload));
			}
			case "sync": {
				if (positionals[0] !== "specs") throw usageError(`Unsupported sync command. Use: openspec sync specs [--change <name>].`);
				if (positionals.length > 2) throw usageError("sync specs accepts at most one change name.");
				const root = requireRoot(cwd);
				const payload = syncSpecsCommand(root, positionals[1] ?? options.change);
				return emit(payload, syncText(payload));
			}
			default:
				throw usageError(`Unknown command "${first}".`);
		}
	} catch (error) {
		const failure =
			error instanceof OpenspecError
				? error
				: new OpenspecError(
						"internal_error",
						error && typeof error.message === "string" ? error.message : String(error),
						"Fix the input or report this error with the command you ran.",
					);
		if (jsonMode) {
			write(stdout, jsonText(failure.toJSON()));
		} else if (failure.code === "usage_error") {
			write(stdout, `${failure.message}\n\n${USAGE}\n`);
		} else {
			write(stderr, `Error: ${failure.message}\nRecovery: ${failure.recovery}\n`);
		}
		return 1;
	}
}
