import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bundledHissCli, hissCliCommand } from "../../lib/workflow/hiss-cli.js";
import { INIT_COMMANDS } from "../../lib/setup/plan.js";

const packageVersion = JSON.parse(readFileSync(fileURLToPath(new URL("../../package.json", import.meta.url)), "utf8")).version;

test("the CLI entry is first-party inside the package, never found on PATH", () => {
	const entry = bundledHissCli();
	assert.ok(isAbsolute(entry));
	assert.ok(existsSync(entry));
	assert.match(entry.replaceAll("\\", "/"), /\/bin\/hiss-cli\.js$/u);
	assert.ok(existsSync(dirname(entry)));
});

test("auto-init uses the bundled CLI and does not generate a second skill set", () => {
	const command = INIT_COMMANDS.hiss.replaceAll("\\", "/");
	assert.ok(command.includes(bundledHissCli().replaceAll("\\", "/")));
	assert.match(command, /\/bin\/hiss-cli\.js init(?:\s|$)/u);
});

test("the bundled CLI runs without a global install", () => {
	const result = spawnSync(process.execPath, [bundledHissCli(), "--version"], { encoding: "utf8", env: { ...process.env, PATH: "", Path: "" } });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout.trim(), packageVersion);
});

test("the command line carries an absolute entry and arguments without shell detection", () => {
	const command = hissCliCommand(["list", "--json"]);
	assert.ok(command.replaceAll("\\", "/").includes(bundledHissCli().replaceAll("\\", "/")));
	assert.match(command, /list --json/u);
	assert.match(command, / /u);
});

test("the package no longer ships a vendored OpenSpec tree", () => {
	const vendor = join(dirname(fileURLToPath(import.meta.url)), "../../vendor/openspec");
	assert.equal(existsSync(vendor), false);
});
