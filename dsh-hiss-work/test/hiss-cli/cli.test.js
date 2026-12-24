import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PACKAGE_DIR, readFile, runCli, tempProject, writeFiles } from "./helpers.js";

const packageVersion = JSON.parse(readFileSync(join(PACKAGE_DIR, "package.json"), "utf8")).version;
const emptyEnv = { ...process.env, PATH: "", Path: "" };

test("version prints the package version with an empty PATH", () => {
	const result = runCli(["version"], { env: emptyEnv });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout.trim(), packageVersion);
	const flag = runCli(["--version"], { env: emptyEnv });
	assert.equal(flag.status, 0, flag.stderr);
	assert.equal(flag.stdout.trim(), packageVersion);
});

test("version --json reports the package version", () => {
	const result = runCli(["version", "--json"], { env: emptyEnv });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.version, packageVersion);
});

test("unknown command prints usage naming every supported command and changes nothing", (t) => {
	const cwd = tempProject(t);
	const result = runCli(["frobnicate"], { cwd });
	assert.notEqual(result.status, 0);
	const output = result.stdout + result.stderr;
	assert.match(output, /Usage: hiss-cli <command> \[options\]/u);
	assert.ok(!output.includes("Usage: openspec"), "usage uses the new command name");
	for (const name of ["init", "context", "list", "show", "status", "instructions", "new change", "validate", "archive", "sync specs", "version"]) {
		assert.ok(output.includes(name), `usage should name ${name}: ${output}`);
	}
	assert.deepEqual(readdirSync(cwd), []);
});

test("unknown command --json returns a machine-readable error", (t) => {
	const cwd = tempProject(t);
	const result = runCli(["frobnicate", "--json"], { cwd });
	assert.notEqual(result.status, 0);
	assert.equal(result.json.ok, false);
	assert.equal(typeof result.json.error.code, "string");
	assert.equal(typeof result.json.error.message, "string");
	assert.equal(typeof result.json.error.recovery, "string");
	assert.ok(result.json.error.recovery.includes("init"));
	assert.deepEqual(readdirSync(cwd), []);
});

test("help lists the supported command set", () => {
	const result = runCli(["--help"]);
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /^Usage: hiss-cli <command> \[options\]$/mu);
	for (const name of ["init", "context", "list", "show", "status", "instructions", "new change", "validate", "archive", "sync specs", "version"]) {
		assert.ok(result.stdout.includes(name), `help should name ${name}`);
	}
});

test("the CLI implementation uses only built-ins and relative imports", () => {
	const files = [join(PACKAGE_DIR, "bin", "hiss-cli.js")];
	const walk = (dir) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const full = join(dir, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (entry.name.endsWith(".js")) files.push(full);
		}
	};
	walk(join(PACKAGE_DIR, "lib", "hiss-cli"));
	assert.ok(files.length > 1);
	for (const file of files) {
		const source = readFileSync(file, "utf8");
		assert.ok(!source.includes("vendor"), `${file} must not reference vendor`);
		for (const match of source.matchAll(/^\s*(?:import|export)\s+(?:[^"';\n]*?\sfrom\s+)?["']([^"']+)["']/gmu)) {
			const specifier = match[1];
			assert.ok(
				specifier.startsWith("node:") || specifier.startsWith("./") || specifier.startsWith("../"),
				`${file} imports unsupported module ${specifier}`,
			);
		}
	}
});

test("init accepts the bundled auto-init flags", (t) => {
	const cwd = tempProject(t);
	const result = runCli(["init", "--tools", "none", "--no-animation", "--scope", "project", "--json"], { cwd, env: emptyEnv });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.root.path, cwd);
	assert.match(readFile(cwd, ".hiss/config.yaml"), /schema:\s*spec-driven/u);
	assert.equal(readFile(cwd, ".hiss/.gitignore"), "*\n");
	assert.deepEqual(result.json.created, [".hiss/config.yaml", ".hiss/.gitignore"]);
});

test("init writes config and changes nothing on a second run", (t) => {
	const cwd = tempProject(t);
	writeFiles(cwd, { ".hiss/config.yaml": "schema: spec-driven\nskillsScope: project\n# keep me\n" });
	const before = readFile(cwd, ".hiss/config.yaml");
	const result = runCli(["init", "--json"], { cwd });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.json.alreadyInitialized, true);
	assert.deepEqual(result.json.created, []);
	assert.equal(readFile(cwd, ".hiss/config.yaml"), before);
});
