import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bundledCodegraph, codegraphCommand } from "../../lib/codegraph/cli.js";
import {
	CODEGRAPH_SERVER_NAME,
	applyCodegraph,
	codegraphConfig,
	codegraphManagerEntry,
	guidanceFor,
} from "../../lib/codegraph/index.js";

function makeContext({ manager, inject, plugin } = {}) {
	const captures = { sections: [], plugins: [], registrations: [], logs: [] };
	const ctx = {
		logger: {
			warn(message) { captures.logs.push(String(message)); },
			info(message) { captures.logs.push(String(message)); },
		},
		systemPrompt: {
			section(section) {
				captures.sections.push(section);
				return () => {};
			},
		},
		get(key) {
			if (key === "mcpManager") return manager;
			return undefined;
		},
		plugin(pluginModule, config) {
			if (plugin) return plugin(pluginModule, config);
			captures.plugins.push({ plugin: pluginModule, config });
			return { dispose() {} };
		},
		inject(services, callback) {
			if (inject) return inject(services, callback);
			if (services.includes("systemPrompt")) callback(ctx);
			return undefined;
		},
	};
	if (manager !== undefined) ctx.mcpManager = manager;
	return { ctx, captures };
}

function fakeManager({ collide = false } = {}) {
	const calls = [];
	return {
		calls,
		register(name, entry) {
			calls.push({ name, entry });
			if (collide && name === CODEGRAPH_SERVER_NAME) {
				throw new Error('mcp-manager: server "codegraph" is already configured or registered');
			}
			return () => {};
		},
	};
}

test("codegraphManagerEntry launches the bundled executable for serve --mcp", () => {
	const info = bundledCodegraph();
	const entry = codegraphManagerEntry("C:/ws");
	assert.equal(entry.transport, "stdio");
	assert.equal(entry.command, info.command);
	assert.deepEqual(entry.args, [...info.args, "serve", "--mcp", "--no-telemetry"]);
	assert.deepEqual(entry.env, {});
	assert.equal(entry.cwd, "C:/ws");
	assert.equal(entry.toolCallTimeoutMs, 120000);
});

test("codegraphConfig builds a complete direct mcp-client config from the bundled executable", () => {
	const info = bundledCodegraph();
	const config = codegraphConfig("C:/ws");
	assert.equal(config.transport, "stdio");
	assert.equal(config.serverName, "codegraph");
	assert.equal(config.command, info.command);
	assert.deepEqual(config.args, [...info.args, "serve", "--mcp", "--no-telemetry"]);
	assert.deepEqual(config.env, {});
	assert.equal(config.cwd, "C:/ws");
	assert.equal(config.toolCallTimeoutMs, 120000);
	assert.equal(typeof config.closeTimeoutMs, "number");
	assert.equal(typeof config.expandTemplates, "boolean");
	assert.equal(config.failOnStartupError, false);
	assert.equal(config.toolLoading, "eager");
	assert.equal(typeof config.catalogDescriptionMaxLength, "number");
});

test("applyCodegraph registers the bundled server with an available mcpManager", () => {
	const manager = fakeManager();
	const { ctx, captures } = makeContext({ manager });
	applyCodegraph(ctx);
	assert.equal(captures.registrations.length, 0);
	assert.equal(manager.calls.length, 1);
	assert.equal(manager.calls[0].name, "codegraph");
	assert.equal(manager.calls[0].entry.command, bundledCodegraph().command);
	assert.equal(captures.plugins.length, 0, "manager path does not mount a second client");
	assert.equal(captures.sections.length, 1);
	assert.equal(captures.sections[0].name, "hiss-work:codegraph");
	const text = captures.sections[0].text({ scope: { session: { header: { cwd: "C:/project" } } } });
	assert.match(text, /mcp__codegraph__codegraph_explore/u);
	assert.match(text, /bundled CodeGraph/u);
	assert.match(text, /bundled with dsh-hiss-work/u);
	assert.equal(text.includes("dsh-hiss-plugins"), false);
	assert.match(text, /C:\/project/u);
	assert.match(text, /projectPath/u);
});

test("applyCodegraph mounts dsh-mcp-client directly without an mcpManager", () => {
	const { ctx, captures } = makeContext();
	applyCodegraph(ctx);
	assert.equal(captures.plugins.length, 1);
	const { plugin, config } = captures.plugins[0];
	assert.deepEqual(plugin.inject, ["tools"]);
	assert.equal(typeof plugin.apply, "function");
	assert.equal(config.command, bundledCodegraph().command);
	assert.equal(config.serverName, "codegraph");
	assert.deepEqual(config.args, [...bundledCodegraph().args, "serve", "--mcp", "--no-telemetry"]);
	const text = captures.sections[0].text({ scope: { session: { header: { cwd: "C:/project" } } } });
	assert.match(text, /mcp__codegraph__codegraph_explore/u);
});

test("an occupied codegraph name falls back to the bundled namespace and guidance", () => {
	const manager = fakeManager({ collide: true });
	const { ctx, captures } = makeContext({ manager });
	applyCodegraph(ctx);
	assert.deepEqual(manager.calls.map((call) => call.name), ["codegraph", "codegraph_bundled"]);
	for (const call of manager.calls) {
		assert.equal(call.entry.command, bundledCodegraph().command);
	}
	assert.ok(captures.logs.some((line) => line.includes("codegraph_bundled")));
	assert.ok(captures.logs.every((line) => line.startsWith("dsh-hiss-work: ")));
	const text = captures.sections[0].text({ scope: { session: { header: { cwd: "C:/project" } } } });
	assert.match(text, /mcp__codegraph_bundled__codegraph_explore/u);
	assert.doesNotMatch(text, /mcp__codegraph__codegraph_explore/u);
});

test("missing bundled CodeGraph is logged and never substituted by an external command", () => {
	const manager = fakeManager();
	const { ctx, captures } = makeContext({ manager });
	applyCodegraph(ctx, { resolve: () => { throw new Error("CodeGraph platform package missing"); } });
	assert.equal(manager.calls.length, 0);
	assert.equal(captures.plugins.length, 0);
	assert.ok(captures.logs.some((line) => line.includes("CodeGraph platform package missing")));
	assert.ok(captures.logs.every((line) => line.startsWith("dsh-hiss-work: ")));
});

test("guidanceFor describes the bundled tool without prescribing initialization", () => {
	const dir = mkdtempSync(join(tmpdir(), "codegraph-guidance-"));
	try {
		const text = guidanceFor(dir, "codegraph");
		assert.match(text, /mcp__codegraph__codegraph_explore/u);
		assert.ok(text.includes(dir), text);
		assert.match(text, /projectPath/u);
		assert.match(text, /bundled CodeGraph/u);
		assert.equal(text.includes("init -y"), false, "no unconditional initialization nudge");
		assert.equal(text.includes("no index yet"), false, "an unindexed workspace is not told to initialize here");
		assert.equal(text.includes(codegraphCommand(["init", "-y"])), false);
		const fallback = guidanceFor(dir, "codegraph_bundled");
		assert.match(fallback, /mcp__codegraph_bundled__codegraph_explore/u);
		assert.equal(fallback.includes("init -y"), false);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
