import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { entryFromInput, findConfigPath, loadServers, managerEntry, readConfig, splitArgs, validateEntry, writeConfig } from "../../lib/project-mcp/config.js";

/** Build `{root}/{name}` and return its absolute path. */
function dir(root, name) {
	const path = join(root, name);
	mkdirSync(path, { recursive: true });
	return path;
}

/** Write a marker file so the walk-up logic has something to find. */
function touch(path, content = "{}") {
	writeFileSync(path, content);
	return path;
}

test("findConfigPath prefers the .mcp.json in the session directory", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const project = dir(root, "project");
	touch(join(project, ".git"));
	const expected = touch(join(project, ".mcp.json"));

	assert.equal(await findConfigPath(project), expected);
});

test("findConfigPath walks up to the project root", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const project = dir(root, "project");
	touch(join(project, ".git"));
	const expected = touch(join(project, ".mcp.json"));
	const nested = dir(project, "packages/deep");

	assert.equal(await findConfigPath(nested), expected);
});

test("findConfigPath stops at the git root and ignores an ancestor's .mcp.json", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	touch(join(root, ".git"));
	touch(join(root, ".mcp.json"));
	const nested = dir(root, "nested/project");
	touch(join(nested, ".git"));

	assert.equal(await findConfigPath(nested), undefined);
});

test("findConfigPath returns undefined when no project config exists", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const project = dir(root, "project");
	touch(join(project, ".git"));

	assert.equal(await findConfigPath(project), undefined);
});

/** Build a project directory holding one `.mcp.json` with the given servers. */
function withServers(servers) {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	touch(join(root, ".git"));
	const configPath = touch(join(root, ".mcp.json"), JSON.stringify({ mcpServers: servers }));
	return { root, configPath };
}

test("loadServers maps a stdio server and defaults its cwd to the project", async () => {
	const { root, configPath } = withServers({
		fs: { command: "npx", args: ["-y", "server-fs"], env: { ROOT: "." } },
	});

	const { servers, skipped } = await loadServers(configPath);

	assert.deepEqual(skipped, []);
	assert.deepEqual(servers, [
		{
			serverName: "fs",
			spec: {
				transport: "stdio",
				serverName: "fs",
				command: "npx",
				args: ["-y", "server-fs"],
				env: { ROOT: "." },
				cwd: root,
				expandTemplates: true,
				startupTimeoutMs: 30000,
			},
		},
	]);
});

test("loadServers maps an http server to the streamable-http transport", async () => {
	const { root, configPath } = withServers({
		web: { type: "http", url: "https://example.com/mcp", headers: { Authorization: "Bearer t" } },
	});

	const { servers, skipped } = await loadServers(configPath);

	assert.deepEqual(skipped, []);
	assert.deepEqual(servers, [
		{
			serverName: "web",
			spec: {
				transport: "streamable-http",
				serverName: "web",
				url: "https://example.com/mcp",
				headers: { Authorization: "Bearer t" },
				expandTemplates: true,
				startupTimeoutMs: 30000,
			},
		},
	]);
});

test("loadServers reports an unsupported transport by name", async () => {
	const { root, configPath } = withServers({ old: { type: "sse", url: "https://example.com/sse" } });

	const { servers, skipped } = await loadServers(configPath);

	assert.deepEqual(servers, []);
	assert.equal(skipped.length, 1);
	assert.equal(skipped[0].serverName, "old");
	assert.match(skipped[0].reason, /sse/);
});

test("loadServers skips one invalid server and keeps its siblings", async () => {
	const { root, configPath } = withServers({ bad: { args: ["no-command"] }, good: { command: "npx" } });

	const { servers, skipped } = await loadServers(configPath);

	assert.deepEqual(
		servers.map((server) => server.serverName),
		["good"],
	);
	assert.deepEqual(
		skipped.map((server) => server.serverName),
		["bad"],
	);
	assert.match(skipped[0].reason, /command/);
});

test("loadServers never expands the host environment into an entry", async () => {
	process.env.PROJECT_MCP_TEST_TOKEN = "s3cret";
	try {
		const { configPath } = withServers({
			api: {
				type: "http",
				url: "https://example.com/${PROJECT_MCP_TEST_TOKEN:-none}",
				headers: { Authorization: "Bearer ${PROJECT_MCP_TEST_TOKEN}" },
			},
			files: { command: "npx", env: { TOKEN: "${PROJECT_MCP_TEST_TOKEN}" } },
		});

		const { servers } = await loadServers(configPath);

		const api = servers.find((server) => server.serverName === "api");
		const files = servers.find((server) => server.serverName === "files");
		assert.equal(api.spec.url, "https://example.com/${PROJECT_MCP_TEST_TOKEN:-none}");
		assert.deepEqual(api.spec.headers, { Authorization: "Bearer ${PROJECT_MCP_TEST_TOKEN}" });
		assert.deepEqual(files.spec.env, { TOKEN: "${PROJECT_MCP_TEST_TOKEN}" });
	} finally {
		delete process.env.PROJECT_MCP_TEST_TOKEN;
	}
});

test("loadServers and readConfig accept a UTF-8 BOM", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const configPath = touch(join(root, ".mcp.json"), "\uFEFF" + JSON.stringify({ mcpServers: { fs: { command: "npx" } } }));
	const { servers, skipped } = await loadServers(configPath);
	assert.deepEqual(skipped, []);
	assert.deepEqual(servers.map((server) => server.serverName), ["fs"]);
	assert.deepEqual(await readConfig(configPath), { mcpServers: { fs: { command: "npx" } } });
});

test("loadServers returns nothing for a config without mcpServers", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const configPath = touch(join(root, ".mcp.json"), "{}");

	assert.deepEqual(await loadServers(configPath), { servers: [], skipped: [] });
});

test("loadServers rejects a config whose mcpServers is not an object", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const configPath = touch(join(root, ".mcp.json"), '{"mcpServers": []}');

	await assert.rejects(() => loadServers(configPath), /mcpServers/);
});

test("loadServers rejects a config that is not valid JSON", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const configPath = touch(join(root, ".mcp.json"), "{ not json");

	await assert.rejects(() => loadServers(configPath), /not valid JSON/);
});
test("validateEntry rejects an unusable server name", () => {
	assert.throws(() => validateEntry("bad name", { command: "x" }, "."), /name must match/);
	assert.throws(() => validateEntry("x".repeat(33), { command: "x" }, "."), /name must match/);
	assert.throws(() => validateEntry("ok", { type: "stdio" }, "."), /command must be a non-empty string/);
	assert.doesNotThrow(() => validateEntry("ok", { command: "npx" }, "."));
});

test("writeConfig keeps unrelated keys and round-trips", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const path = join(root, ".mcp.json");
	writeFileSync(path, JSON.stringify({ mcpServers: { old: { command: "a" } }, extra: 1 }));

	await writeConfig(path, { mcpServers: { old: { command: "a" }, fresh: { command: "b" } }, extra: 1 });

	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), {
		mcpServers: { old: { command: "a" }, fresh: { command: "b" } },
		extra: 1,
	});
	rmSync(root, { recursive: true, force: true });
});

test("readConfig reads a missing file as empty and refuses broken JSON by path", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	const path = join(root, ".mcp.json");

	assert.deepEqual(await readConfig(path), {});
	writeFileSync(path, "{oops");
	await assert.rejects(() => readConfig(path), /\.mcp\.json is not valid JSON/);
	rmSync(root, { recursive: true, force: true });
});
test("readConfig refuses an unreadable file instead of pretending it is empty", async () => {
	const root = mkdtempSync(join(tmpdir(), "project-mcp-"));
	await assert.rejects(() => readConfig(root), /(EISDIR|EPERM|EBUSY|EACCES)/);
	rmSync(root, { recursive: true, force: true });
});

test("entryFromInput builds a stdio or http .mcp.json entry", () => {
	assert.deepEqual(entryFromInput({ type: "stdio", command: "npx", args: "-y  server-fs  ." }), {
		type: "stdio",
		command: "npx",
		args: ["-y", "server-fs", "."],
	});
	assert.deepEqual(entryFromInput({ type: "http", url: "https://example.com/mcp" }), {
		type: "http",
		url: "https://example.com/mcp",
	});
	assert.deepEqual(splitArgs(["a", 2, "b"]), ["a", "b"]);
});

test("managerEntry maps a declared server to the manager's flat entry", () => {
	assert.deepEqual(managerEntry({ type: "http", url: "https://x/mcp", headers: { A: "b" } }, "/proj"), {
		transport: "streamable-http",
		url: "https://x/mcp",
		headers: { A: "b" },
		enabled: true,
	});
	assert.deepEqual(managerEntry({ command: "npx", args: ["-y", "s"], cwd: "sub" }, "/proj"), {
		transport: "stdio",
		command: "npx",
		args: ["-y", "s"],
		env: {},
		cwd: resolve("/proj", "sub"),
		enabled: true,
	});
});