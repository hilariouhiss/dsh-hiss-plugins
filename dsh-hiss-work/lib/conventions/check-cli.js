/**
 * Deterministic validator CLI for commit messages and changelogs.
 * Runs on Node built-ins only; never reads PATH or networks.
 * @module dsh-hiss-work/conventions/check-cli
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { readSettingsSync, settingsPath } from "../setup/settings.js";
import { validateChangelog } from "./changelog.js";
import { validateCommitMessage } from "./commit.js";

const PACKAGE_VERSION = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;

const USAGE = [
	"Usage: hiss-check <command> [options]",
	"",
	"Commands:",
	"  commit-msg <file>      validate a commit message file (- reads stdin)",
	"  changelog [path]       validate a changelog (default ./CHANGELOG.md)",
	"  version                print the plugin package version",
	"",
	"Options:",
	"  --json                 print a machine-readable result",
	"  --settings <path>      settings document consulted by commit-msg",
	"  -h, --help             show this help",
	"",
	"Exit codes: 0 valid or skipped, 1 validation failure, 2 usage or read error.",
	"",
].join("\n");

class UsageError extends Error {}

/**
 * Parse options and positional arguments in any order.
 * @param {string[]} tokens - arguments after the command.
 * @returns {{ positionals: string[], options: { json: boolean, help: boolean, settings: string | undefined } }} parsed arguments.
 */
function parseArgs(tokens) {
	const positionals = [];
	const options = { json: false, help: false, settings: undefined };
	for (let index = 0; index < tokens.length; index++) {
		const token = tokens[index];
		if (token === "--") {
			positionals.push(...tokens.slice(index + 1));
			break;
		}
		if (token === "--json") {
			options.json = true;
			continue;
		}
		if (token === "--help" || token === "-h") {
			options.help = true;
			continue;
		}
		if (token === "--settings") {
			const value = tokens[++index];
			if (value === undefined) throw new UsageError("option --settings requires a path");
			options.settings = value;
			continue;
		}
		const equals = /^--settings=(.*)$/u.exec(token);
		if (equals !== null) {
			if (equals[1] === "") throw new UsageError("option --settings requires a path");
			options.settings = equals[1];
			continue;
		}
		if (token.startsWith("-") && token !== "-") throw new UsageError(`unknown option "${token}"`);
		positionals.push(token);
	}
	return { positionals, options };
}

/**
 * Write a usage error to stderr.
 * @param {{ stderr: { write(text: string): unknown } }} io - output sinks.
 * @param {string} message - the error text.
 * @returns {number} always 2.
 */
function usageFailure(io, message) {
	io.stderr.write(`hiss-check: ${message}\n\n${USAGE}`);
	return 2;
}

/**
 * Read the message file or stdin, reporting read failures as exit-code-2 diagnostics.
 * @param {string} file - path, or "-" for stdin.
 * @param {{ stdout: { write(text: string): unknown }, stderr: { write(text: string): unknown } }} io - output sinks.
 * @param {boolean} json - whether to emit a JSON diagnostic.
 * @param {string} command - the command name for the JSON diagnostic.
 * @returns {string | undefined} the file text, or undefined after reporting a read failure.
 */
function readInput(file, io, json, command) {
	try {
		return file === "-" ? readFileSync(0, "utf8") : readFileSync(file, "utf8");
	} catch (error) {
		const message = `cannot read ${file === "-" ? "stdin" : `"${file}"`}: ${error?.message ?? String(error)}`;
		if (json) {
			io.stdout.write(`${JSON.stringify({ ok: false, command, errors: [{ rule: "io", message }] }, null, 2)}\n`);
		} else {
			io.stderr.write(`hiss-check: ${message}\n`);
		}
		return undefined;
	}
}

/**
 * Emit validation results and map them to an exit code.
 * @param {{ stdout: { write(text: string): unknown }, stderr: { write(text: string): unknown } }} io - output sinks.
 * @param {{ command: string, file: string, json: boolean, result: { ok: boolean, errors: Array<{ line?: number, rule: string, message: string }> } }} outcome - result to report.
 * @returns {number} 0 when valid, 1 otherwise.
 */
function report(io, { command, file, json, result }) {
	if (json) {
		io.stdout.write(`${JSON.stringify({ ok: result.ok, command, errors: result.errors }, null, 2)}\n`);
	} else if (!result.ok) {
		for (const error of result.errors) {
			const location = error.line === undefined ? file : `${file}:${error.line}`;
			io.stderr.write(`${location}: ${error.message}\n`);
		}
	}
	return result.ok ? 0 : 1;
}

/**
 * Run the hiss-check CLI.
 * @param {string[]} argv - command-line arguments after the script path.
 * @param {{ stdout: { write(text: string): unknown }, stderr: { write(text: string): unknown } }} [io] - output sinks.
 * @returns {number} the process exit code.
 */
export function run(argv, io = { stdout: process.stdout, stderr: process.stderr }) {
	const [command, ...rest] = argv;
	let parsed;
	try {
		parsed = parseArgs(rest);
	} catch (error) {
		if (error instanceof UsageError) return usageFailure(io, error.message);
		throw error;
	}
	const { positionals, options } = parsed;
	if (options.help || command === "--help" || command === "-h") {
		io.stdout.write(USAGE);
		return 0;
	}
	if (command === undefined) return usageFailure(io, "missing command");
	if (options.settings !== undefined && command !== "commit-msg") return usageFailure(io, "option --settings is only valid for commit-msg");

	switch (command) {
		case "version": {
			if (positionals.length > 0) return usageFailure(io, "version takes no arguments");
			io.stdout.write(`${PACKAGE_VERSION}\n`);
			return 0;
		}
		case "commit-msg": {
			if (positionals.length !== 1) {
				return usageFailure(io, positionals.length === 0 ? "commit-msg requires a message file (or - for stdin)" : `commit-msg takes one message file, got ${positionals.length}`);
			}
			const file = positionals[0];
			const settings = options.settings ?? settingsPath(homedir());
			if (readSettingsSync(settings).conventionalCommits === false) {
				if (options.json) io.stdout.write(`${JSON.stringify({ ok: true, command, skipped: true, errors: [] }, null, 2)}\n`);
				return 0;
			}
			const text = readInput(file, io, options.json, command);
			if (text === undefined) return 2;
			return report(io, { command, file, json: options.json, result: validateCommitMessage(text) });
		}
		case "changelog": {
			if (positionals.length > 1) return usageFailure(io, `changelog takes at most one path, got ${positionals.length}`);
			const file = positionals[0] ?? "./CHANGELOG.md";
			const text = readInput(file, io, options.json, command);
			if (text === undefined) return 2;
			return report(io, { command, file, json: options.json, result: validateChangelog(text) });
		}
		default:
			return usageFailure(io, `unknown command "${command}"`);
	}
}
