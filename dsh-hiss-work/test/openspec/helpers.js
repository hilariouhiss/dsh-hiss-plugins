import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const BIN = join(PACKAGE_DIR, "bin", "openspec.js");

/** Run the CLI synchronously and parse stdout as JSON when possible. */
export function runCli(args, options = {}) {
	const result = spawnSync(process.execPath, [BIN, ...args], {
		cwd: options.cwd,
		encoding: "utf8",
		env: options.env ?? process.env,
	});
	let json;
	try {
		json = JSON.parse(result.stdout);
	} catch {
		json = undefined;
	}
	return { status: result.status, stdout: result.stdout, stderr: result.stderr, json };
}

/** Create a temporary project directory that tests remove afterwards. */
export function tempProject(t) {
	let dir;
	const candidates = [tmpdir(), join(process.env.WINDIR ?? process.env.SystemRoot ?? "", "Temp"), "C:\\Temp", "/tmp"].filter(Boolean);
	for (const base of candidates) {
		try {
			if (!statSync(base).isDirectory()) continue;
			if (hasOpenspecAncestor(base)) continue;
			dir = mkdtempSync(join(base, "openspec-cli-test-"));
			break;
		} catch {
			// Try the next candidate base.
		}
	}
	if (!dir) throw new Error("No temporary directory without an ancestor openspec/ was found");
	if (t) t.after(() => rmSync(dir, { recursive: true, force: true }));
	return dir;
}

function hasOpenspecAncestor(directory) {
	let current = resolve(directory);
	while (true) {
		if (existsSync(join(current, "openspec"))) return true;
		const parent = dirname(current);
		if (parent === current) return false;
		current = parent;
	}
}

/** Write a set of root-relative files into a directory. */
export function writeFiles(root, files) {
	for (const [path, content] of Object.entries(files)) {
		const full = join(root, path);
		mkdirSync(dirname(full), { recursive: true });
		writeFileSync(full, content, "utf8");
	}
}

/** Read a root-relative file as UTF-8. */
export function readFile(root, path) {
	return readFileSync(join(root, path), "utf8");
}

/** Today's local date in YYYY-MM-DD form. */
export function today() {
	const now = new Date();
	const pad = (value) => String(value).padStart(2, "0");
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A well-formed delta for a new capability. */
export function newCapabilityDelta(purpose = "Lets users export their data in a portable format they can keep or import elsewhere.") {
	return [
		"# Spec Delta",
		"",
		"## Purpose",
		"",
		purpose,
		"",
		"## ADDED Requirements",
		"",
		"### Requirement: Export data",
		"",
		"The system SHALL let users export their data as CSV.",
		"",
		"#### Scenario: Successful export",
		"",
		"- **WHEN** the user clicks Export",
		"- **THEN** the system downloads a CSV file",
		"",
	].join("\n");
}

/** A well-formed main spec with one capability and the given requirements. */
export function mainSpec(id, purpose, requirements) {
	const blocks = requirements.map(({ name, text, scenarios }) => {
		const lines = [`### Requirement: ${name}`, "", text, ""];
		for (const scenario of scenarios) {
			lines.push(`#### Scenario: ${scenario.name}`, "", scenario.when ?? "- **WHEN** something happens", scenario.then ?? "- **THEN** something happens", "");
		}
		return lines.join("\n");
	});
	return [`# ${id} Specification`, "", "## Purpose", "", purpose, "", "## Requirements", "", ...blocks].join("\n").trimEnd() + "\n";
}
