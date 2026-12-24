import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, isAbsolute } from "node:path";
import { bundledCodegraph, codegraphCommand } from "../../lib/codegraph/cli.js";
import { INIT_COMMANDS } from "../../lib/setup/plan.js";

const portable = (value) => value.replaceAll("\\", "/");

test("bundled CodeGraph resolves from the plugin's own dependency tree", () => {
	const info = bundledCodegraph();
	assert.equal(info.version, "1.6.7");
	assert.ok(isAbsolute(info.command));
	assert.ok(existsSync(info.command), info.command);
	assert.match(portable(info.packageRoot), /\/node_modules\/@colbymchenry\/codegraph$/u);
	assert.match(portable(info.platformRoot), /\/node_modules\/@colbymchenry\/codegraph-[a-z0-9]+-[a-z0-9]+$/u);
	if (process.platform === "win32") {
		assert.equal(basename(info.command), "node.exe");
		assert.ok(info.args.includes("--liftoff-only"));
		assert.ok(info.args.includes("--disable-warning=ExperimentalWarning"));
		assert.ok(info.args.some((arg) => portable(arg).endsWith("/lib/dist/bin/codegraph.js")));
	} else {
		assert.equal(basename(info.command), "codegraph");
	}
});

test("bundled CodeGraph runs with an empty PATH and ignores external executables", () => {
	const info = bundledCodegraph();
	const result = spawnSync(info.command, [...info.args, "--version"], {
		encoding: "utf8",
		env: { ...process.env, PATH: "", Path: "" },
	});
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout.trim(), "1.6.7");
});

test("the bundled command carries an absolute executable path and fixed arguments", () => {
	const info = bundledCodegraph();
	const command = portable(codegraphCommand(["init", "-y"]));
	assert.ok(command.includes(portable(info.command)), command);
	assert.ok(command.includes("init -y"), command);
	assert.equal(command.startsWith("codegraph "), false);
	assert.equal(INIT_COMMANDS.codegraph, codegraphCommand(["init", "-y"]));
	assert.equal(portable(INIT_COMMANDS.codegraph).includes("/node_modules/@colbymchenry/codegraph"), true);
});

test("a missing platform bundle fails clearly without PATH fallback", () => {
	assert.throws(
		() => bundledCodegraph({ platform: "plan9", arch: "mips" }),
		/CodeGraph platform package @colbymchenry\/codegraph-plan9-mips is not installed/u,
	);
});

test("the package pins CodeGraph and records its bundled attribution", () => {
	const manifest = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
	const notices = readFileSync(new URL("../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8");
	assert.equal(manifest.dependencies?.["@colbymchenry/codegraph"], "1.6.7");
	assert.equal(manifest.peerDependencies?.["@deepseek-ai/dsh-mcp-client"], "^0.3.0-rc.1 || ^0.4.0-alpha.1");
	assert.equal(manifest.devDependencies?.["@deepseek-ai/dsh-mcp-client"], "0.4.0-alpha.1");
	assert.match(notices, /@colbymchenry\/codegraph@1\.6\.7[^\n]*MIT/u);
});
