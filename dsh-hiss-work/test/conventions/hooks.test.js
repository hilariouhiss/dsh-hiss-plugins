import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { HOOK_MARKER, gitHooksDir, hookScript, installCommitMsgHook, removeCommitMsgHook } from "../../lib/conventions/hooks.js";
import { settingsPath } from "../../lib/setup/settings.js";

const tempDirs = [];
const originalEnv = {
	GIT_CONFIG_GLOBAL: process.env.GIT_CONFIG_GLOBAL,
	GIT_CONFIG_NOSYSTEM: process.env.GIT_CONFIG_NOSYSTEM,
};

/** Create a temp directory that is removed after the file finishes; resolve Windows 8.3 aliases to their canonical path. */
function makeTempDir(prefix) {
	const raw = mkdtempSync(join(tmpdir(), prefix));
	tempDirs.push(raw);
	return realpathSync.native(raw);
}

/** Run a git command that must succeed. */
function git(repo, args) {
	return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

/** Create a real temporary git repository with an identity and no signing. */
function createRepo() {
	const repo = makeTempDir("hiss-hooks-repo-");
	execFileSync("git", ["init", "-q"], { cwd: repo, stdio: "ignore" });
	git(repo, ["config", "user.email", "hooks-test@example.com"]);
	git(repo, ["config", "user.name", "Hooks Test"]);
	git(repo, ["config", "commit.gpgsign", "false"]);
	return repo;
}

/** Normalize a path the way the hook script embeds it. */
function toPosix(path) {
	return path.replace(/\\/g, "/");
}

/** Options pointing the hook at a fake validator and settings file. */
function hookOptions(repo) {
	return {
		nodePath: join(repo, "fake-node", "node"),
		entryPath: join(repo, "fake-package", "bin", "hiss-check.js"),
		settingsPath: join(repo, "fake-home", "hiss-work.json"),
	};
}

before(() => {
	// Isolate git from the developer's global/system config so a real core.hooksPath or signing setup never leaks in.
	const configFile = join(makeTempDir("hiss-hooks-gitconfig-"), "gitconfig");
	writeFileSync(configFile, "");
	process.env.GIT_CONFIG_GLOBAL = configFile;
	process.env.GIT_CONFIG_NOSYSTEM = "1";
});

after(() => {
	for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
	for (const [key, value] of Object.entries(originalEnv)) {
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
});

test("hookScript renders a POSIX sh hook with LF endings and safe quoting", () => {
	const script = hookScript({
		nodePath: "C:\\Program Files\\it's node\\node.exe",
		entryPath: "/opt/it's/check.js",
		settingsPath: "/tmp/settings.json",
	});
	const lines = script.split("\n");
	assert.equal(lines[0], "#!/bin/sh");
	assert.equal(lines[1], HOOK_MARKER);
	assert.ok(lines.includes("export ELECTRON_RUN_AS_NODE=1"));
	assert.equal(script.includes("\r"), false);
	assert.ok(script.endsWith("\n"));
	assert.ok(lines[3].startsWith("exec "));
	assert.ok(lines[3].includes("'C:/Program Files/it'\\''s node/node.exe'"));
	assert.ok(lines[3].includes("'/opt/it'\\''s/check.js'"));
	assert.ok(lines[3].includes("commit-msg \"$1\" --settings '/tmp/settings.json'"));
});

test("hookScript defaults to the package validator and home settings path", () => {
	const script = hookScript();
	const lines = script.split("\n");
	assert.equal(lines[0], "#!/bin/sh");
	assert.equal(lines[1], HOOK_MARKER);
	assert.ok(script.includes(toPosix(process.execPath)));
	assert.ok(script.includes(toPosix(fileURLToPath(new URL("../../bin/hiss-check.js", import.meta.url)))));
	assert.ok(script.includes(toPosix(settingsPath(homedir()))));
});

test("fresh install writes an executable managed hook and is idempotent", () => {
	const repo = createRepo();
	const options = hookOptions(repo);
	const result = installCommitMsgHook(repo, options);
	assert.equal(result.status, "installed");
	assert.ok(result.path);
	const hookPath = result.path;
	assert.equal(dirname(realpathSync(hookPath)), join(realpathSync(repo), ".git", "hooks"));
	const content = readFileSync(hookPath, "utf8");
	assert.equal(content, hookScript(options));
	assert.ok(content.includes(HOOK_MARKER));
	assert.ok(content.includes(toPosix(options.nodePath)));
	assert.ok(content.includes(toPosix(options.entryPath)));
	assert.ok(content.includes(toPosix(options.settingsPath)));
	if (process.platform !== "win32") {
		assert.equal(statSync(hookPath).mode & 0o777, 0o755);
		assert.notEqual(statSync(hookPath).mode & 0o111, 0);
	} else {
		assert.doesNotThrow(() => readFileSync(hookPath, "utf8"));
	}
	const again = installCommitMsgHook(repo, options);
	assert.equal(again.status, "unchanged");
	assert.equal(again.path, hookPath);
	assert.equal(readFileSync(hookPath, "utf8"), content);
});

test("stale managed content is rewritten and keeps the marker", () => {
	const repo = createRepo();
	const hooksDir = join(repo, ".git", "hooks");
	mkdirSync(hooksDir, { recursive: true });
	const hookPath = join(hooksDir, "commit-msg");
	const stale = `#!/bin/sh\n${HOOK_MARKER}\nexec old-validator\n`;
	writeFileSync(hookPath, stale);
	const options = hookOptions(repo);
	const result = installCommitMsgHook(repo, options);
	assert.equal(result.status, "updated");
	assert.ok(result.path);
	const content = readFileSync(hookPath, "utf8");
	assert.notEqual(content, stale);
	assert.ok(content.includes(HOOK_MARKER));
	assert.equal(content, hookScript(options));
	if (process.platform !== "win32") assert.equal(statSync(hookPath).mode & 0o777, 0o755);
});

test("foreign commit-msg hook keeps its exact bytes and blocks install and removal", () => {
	const repo = createRepo();
	const hooksDir = join(repo, ".git", "hooks");
	mkdirSync(hooksDir, { recursive: true });
	const hookPath = join(hooksDir, "commit-msg");
	const foreign = Buffer.from("#!/bin/sh\necho 'my own hook' >&2\r\nexit 1\n", "utf8");
	writeFileSync(hookPath, foreign);
	const install = installCommitMsgHook(repo, hookOptions(repo));
	assert.equal(install.status, "foreign");
	assert.equal(install.path, hookPath);
	assert.deepEqual(readFileSync(hookPath), foreign);
	const removal = removeCommitMsgHook(repo);
	assert.equal(removal.status, "foreign");
	assert.equal(removal.path, hookPath);
	assert.deepEqual(readFileSync(hookPath), foreign);
});

test("non-git directories return not-git and nothing is written", () => {
	const dir = makeTempDir("hiss-hooks-nogit-");
	const nested = join(dir, "some", "nested");
	mkdirSync(nested, { recursive: true });
	assert.equal(gitHooksDir(dir), undefined);
	assert.equal(gitHooksDir(nested), undefined);
	const result = installCommitMsgHook(dir);
	assert.equal(result.status, "not-git");
	assert.equal(result.path, undefined);
	assert.deepEqual(readdirSync(dir), ["some"]);
	assert.deepEqual(readdirSync(nested), []);
	assert.equal(removeCommitMsgHook(dir).status, "not-git");
});

test("removeCommitMsgHook removes only managed hooks and reports absent files", () => {
	const repo = createRepo();
	const hookPath = join(repo, ".git", "hooks", "commit-msg");
	assert.equal(removeCommitMsgHook(repo).status, "absent");
	assert.equal(existsSync(hookPath), false);
	assert.equal(installCommitMsgHook(repo, hookOptions(repo)).status, "installed");
	assert.equal(existsSync(hookPath), true);
	const removed = removeCommitMsgHook(repo);
	assert.equal(removed.status, "removed");
	assert.equal(removed.path, hookPath);
	assert.equal(existsSync(hookPath), false);
	assert.equal(removeCommitMsgHook(repo).status, "absent");
});

test("core.hooksPath is honored for relative and absolute hooks directories", () => {
	const repo = createRepo();
	const nested = join(repo, "src", "nested");
	mkdirSync(nested, { recursive: true });
	git(repo, ["config", "core.hooksPath", "custom-hooks"]);
	const relativeDir = resolve(repo, "custom-hooks");
	assert.equal(resolve(gitHooksDir(nested)), relativeDir);
	const relative = installCommitMsgHook(nested, hookOptions(repo));
	assert.equal(relative.status, "installed");
	assert.equal(relative.path, join(relativeDir, "commit-msg"));
	assert.equal(existsSync(join(relativeDir, "commit-msg")), true);
	assert.equal(existsSync(join(repo, ".git", "hooks", "commit-msg")), false);

	const absoluteRepo = createRepo();
	const absoluteDir = join(makeTempDir("hiss-hooks-custom-"), "hooks-outside-repo");
	git(absoluteRepo, ["config", "core.hooksPath", toPosix(absoluteDir)]);
	assert.equal(resolve(gitHooksDir(absoluteRepo)), absoluteDir);
	const absolute = installCommitMsgHook(absoluteRepo, hookOptions(absoluteRepo));
	assert.equal(absolute.status, "installed");
	assert.equal(absolute.path, join(absoluteDir, "commit-msg"));
	assert.equal(existsSync(join(absoluteDir, "commit-msg")), true);
});

test("install failures return failed with a message instead of throwing", () => {
	const repo = createRepo();
	writeFileSync(join(repo, "blocked"), "not a directory");
	git(repo, ["config", "core.hooksPath", "blocked/nested"]);
	const result = installCommitMsgHook(repo, hookOptions(repo));
	assert.equal(result.status, "failed");
	assert.equal(typeof result.message, "string");
	assert.ok(result.message.length > 0);
});

test("live git commits honor the managed hook and the conventionalCommits switch", () => {
	const repo = createRepo();
	const settingsFile = join(makeTempDir("hiss-hooks-settings-"), "hiss-work.json");
	writeFileSync(settingsFile, JSON.stringify({ conventionalCommits: true }));
	const options = { settingsPath: settingsFile };
	const install = installCommitMsgHook(repo, options);
	assert.equal(install.status, "installed");
	assert.ok(install.path);
	const hookPath = install.path;

	const rejected = spawnSync("git", ["-C", repo, "commit", "--allow-empty", "-m", "update stuff"], { encoding: "utf8" });
	assert.notEqual(rejected.status, 0, `invalid message should be rejected:\n${rejected.stdout}\n${rejected.stderr}`);
	const headAfterReject = spawnSync("git", ["-C", repo, "rev-parse", "--verify", "HEAD"], { encoding: "utf8" });
	assert.notEqual(headAfterReject.status, 0, "rejected commit must not be recorded");

	const accepted = spawnSync("git", ["-C", repo, "commit", "--allow-empty", "-m", "feat: add thing"], { encoding: "utf8" });
	assert.equal(accepted.status, 0, `conventional message should pass:\n${accepted.stdout}\n${accepted.stderr}`);
	assert.equal(git(repo, ["log", "-1", "--pretty=%s"]).trim(), "feat: add thing");

	// A stale managed hook that stays installed must pass once the saved setting disables the check.
	writeFileSync(settingsFile, JSON.stringify({ conventionalCommits: false }));
	assert.equal(existsSync(hookPath), true);
	const off = spawnSync("git", ["-C", repo, "commit", "--allow-empty", "-m", "update stuff"], { encoding: "utf8" });
	assert.equal(off.status, 0, `disabled switch should pass any message:\n${off.stdout}\n${off.stderr}`);
	assert.equal(git(repo, ["log", "-1", "--pretty=%s"]).trim(), "update stuff");
});
