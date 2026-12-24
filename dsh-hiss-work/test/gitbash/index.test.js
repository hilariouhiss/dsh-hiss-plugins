import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SandboxBashExecutor } from "@deepseek-ai/dsh-bash-sandbox";
import * as BashTool from "@deepseek-ai/dsh-tool-bash";
import * as gitbashModule from "../../lib/gitbash/index.js";
import { mountGitBash } from "../../lib/gitbash/index.js";

/** A realm that records its isolation chain and the plugins mounted inside it. */
function makeRealm(captures, path) {
	return {
		path,
		isolate(name) {
			captures.isolated.push([...path, name]);
			return makeRealm(captures, [...path, name]);
		},
		plugin(plugin, config) {
			captures.mounted.push({ plugin, config, path });
			return { dispose() {} };
		},
	};
}

/** A root host context whose root `shell` and root plugin mount are observed. */
function makeContext(captures) {
	const shell = { host: "root-shell" };
	const realm = makeRealm(captures, []);
	return {
		shell,
		isolate(name) {
			captures.isolated.push([name]);
			return makeRealm(captures, [name]);
		},
		plugin(plugin, config) {
			captures.rootMounted.push({ plugin, config, realm });
			return { dispose() {} };
		},
		logger: { warn: (line) => captures.warnings.push(line) },
	};
}

function capturesOf() {
	return { mounted: [], rootMounted: [], isolated: [], warnings: [] };
}

/** Run a callback with a synthetic process.platform. */
function withPlatform(value, callback) {
	const previous = Object.getOwnPropertyDescriptor(process, "platform");
	Object.defineProperty(process, "platform", { ...previous, value });
	try {
		return callback();
	} finally {
		Object.defineProperty(process, "platform", previous);
	}
}

/** Run a callback on Windows with a resolvable Git Bash path. */
function withResolvedGitBash(callback) {
	const previous = process.env.DSH_GIT_BASH;
	const directory = mkdtempSync(join(tmpdir(), "hiss-gitbash-"));
	const bash = join(directory, "bash.exe");
	writeFileSync(bash, "");
	process.env.DSH_GIT_BASH = bash;
	try {
		return withPlatform("win32", callback);
	} finally {
		if (previous === undefined) delete process.env.DSH_GIT_BASH;
		else process.env.DSH_GIT_BASH = previous;
		rmSync(directory, { recursive: true, force: true });
	}
}

test("the gitbash module is a plain mount function with no plugin exports", () => {
	assert.equal(typeof mountGitBash, "function");
	assert.equal(gitbashModule.mountGitBash, mountGitBash);
	for (const key of ["apply", "name", "inject"]) assert.equal(key in gitbashModule, false, key);
});

test("on non-Windows platforms nothing is resolved, isolated or mounted", () => {
	const previous = process.env.DSH_GIT_BASH;
	process.env.DSH_GIT_BASH = join(tmpdir(), "dsh-gitbash-missing", "bash.exe");
	try {
		withPlatform("linux", () => {
			const captures = capturesOf();
			const ctx = makeContext(captures);
			mountGitBash(ctx);
			assert.deepEqual(captures.mounted, []);
			assert.deepEqual(captures.rootMounted, []);
			assert.deepEqual(captures.isolated, []);
			assert.deepEqual(captures.warnings, []);
		});
	} finally {
		if (previous === undefined) delete process.env.DSH_GIT_BASH;
		else process.env.DSH_GIT_BASH = previous;
	}
});

test("a machine without Git Bash skips mounting and logs one warning", () => {
	const previous = process.env.DSH_GIT_BASH;
	process.env.DSH_GIT_BASH = join(tmpdir(), "dsh-gitbash-missing", "bash.exe");
	try {
		withPlatform("win32", () => {
			const captures = capturesOf();
			const ctx = makeContext(captures);
			mountGitBash(ctx);
			assert.deepEqual(captures.mounted, [], "no half-mounted realm");
			assert.deepEqual(captures.rootMounted, [], "nothing mounts on the root context");
			assert.deepEqual(captures.isolated, [], "no realm is created");
			assert.equal(captures.warnings.length, 1);
			assert.match(captures.warnings[0], /DSH_GIT_BASH/u);
			assert.match(captures.warnings[0], /^dsh-hiss-work:/u);
		});
	} finally {
		if (previous === undefined) delete process.env.DSH_GIT_BASH;
		else process.env.DSH_GIT_BASH = previous;
	}
});

test("mountGitBash creates ctx.isolate('shell').isolate('settings') and mounts the executor then the bash tool inside it", () => {
	withResolvedGitBash(() => {
		const captures = capturesOf();
		const ctx = makeContext(captures);
		const rootShell = ctx.shell;
		mountGitBash(ctx);

		assert.deepEqual(captures.isolated, [["shell"], ["shell", "settings"]], "the realm isolates shell then settings");
		assert.equal(captures.mounted.length, 2, "the realm mounts exactly the executor and its consumer");
		const [executor, tool] = captures.mounted;
		assert.deepEqual(executor.path, ["shell", "settings"]);
		assert.deepEqual(tool.path, ["shell", "settings"]);
		assert.equal(typeof executor.plugin, "function", "the provider half is a plugin class");
		assert.equal(executor.config, undefined, "the single row carries no executor config");
		assert.equal(tool.plugin, BashTool, "the consumer half is the host's bash tool module");
		assert.equal(tool.config, undefined, "the host tool keeps its own config");
		assert.deepEqual(captures.rootMounted, [], "nothing is mounted on the root context");
		assert.equal(ctx.shell, rootShell, "the host's root shell is untouched");
	});
});

test("the mounted executor is wired to the host's sandbox-consuming executor", () => {
	withResolvedGitBash(() => {
		const captures = capturesOf();
		mountGitBash(makeContext(captures));
		const [executor] = captures.mounted;

		assert.ok(executor.plugin.prototype instanceof SandboxBashExecutor, "it must extend the host's executor");
		assert.deepEqual(executor.plugin.inject, SandboxBashExecutor.inject, "the host executor's injection contract carries over");
		assert.ok(
			Object.hasOwn(executor.plugin.prototype, "confine"),
			"the resolved bash.exe must be substituted at the confinement boundary",
		);
	});
});
