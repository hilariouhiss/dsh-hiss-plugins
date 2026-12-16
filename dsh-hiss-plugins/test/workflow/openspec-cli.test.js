import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, isAbsolute } from "node:path";
import { bundledOpenspec, openspecCommand } from "../../lib/workflow/openspec-cli.js";
import { INIT_COMMANDS } from "../../lib/setup/plan.js";

test("the CLI entry is bundled inside the package, never found on PATH", () => {
	const entry = bundledOpenspec();
	assert.ok(isAbsolute(entry));
	assert.ok(existsSync(entry));
	assert.match(entry.replaceAll("\\", "/"), /\/vendor\/openspec\/bin\/openspec\.js$/u);
	assert.ok(existsSync(dirname(entry)));
});

test("auto-init uses the bundled CLI and does not generate a second skill set", () => {
	const command = INIT_COMMANDS.openspec.replaceAll("\\", "/");
	assert.ok(command.includes(bundledOpenspec().replaceAll("\\", "/")));
	assert.match(command, /init --tools none --no-animation --scope project/u);
});

test("the bundled CLI runs without a global install", () => {
	const result = spawnSync(process.execPath, [bundledOpenspec(), "--version"], { encoding: "utf8", env: { ...process.env, PATH: "", Path: "" } });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout.trim(), "2.4.1");
});

test("the command line carries an absolute entry and arguments without shell detection", () => {
	const command = openspecCommand(["list", "--json"]);
	assert.ok(command.replaceAll("\\", "/").includes(bundledOpenspec().replaceAll("\\", "/")));
	assert.match(command, /list --json/u);
	assert.match(command, / /u);
});
