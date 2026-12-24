import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import {
	GLOBAL_SECTION,
	PROJECT_SECTION,
	MAX_RULE_BYTES,
	applyRulesPrompt,
	dispatchRules,
	emptyRules,
	globalRulesText,
	normalizeRules,
	projectRuleOf,
	projectRulesText,
	readRulesSync,
	ruleSectionDefinitions,
	rulesPath,
	writeRules,
	workspaceList,
} from "../../lib/setup/rules.js";

const dirs = [];
function workspace() {
	const dir = mkdtempSync(join(tmpdir(), "hiss-rules-"));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

test("the rules store lives under the harness home", () => {
	assert.equal(rulesPath("C:/home"), join("C:/home", ".dsh", "hiss-work-rules.json"));
	assert.equal(GLOBAL_SECTION, "hiss-work:rules-global");
	assert.equal(PROJECT_SECTION, "hiss-work:rules-project");
});

test("normalization keeps strings and drops other shapes", () => {
	assert.deepEqual(normalizeRules(null), emptyRules());
	assert.deepEqual(normalizeRules({ global: 3, projects: [] }), emptyRules());
	assert.deepEqual(
		normalizeRules({ global: "global", projects: { [resolve("/repo")]: "project", bad: 7 } }),
		{ global: "global", projects: { [resolve("/repo")]: "project" } },
	);
});

test("a missing or corrupt store reads as empty", () => {
	const dir = workspace();
	assert.deepEqual(readRulesSync(join(dir, "missing.json")), emptyRules());
	const bad = join(dir, "bad.json");
	writeFileSync(bad, "{not json");
	assert.deepEqual(readRulesSync(bad), emptyRules());
});

test("the store round-trips and leaves no temporary file", async () => {
	const dir = workspace();
	const path = join(dir, "nested", "hiss-work-rules.json");
	await writeRules(path, { global: "g", projects: { [resolve("/repo")]: "p" } });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { global: "g", projects: { [resolve("/repo")]: "p" } });
	assert.deepEqual(readdirSync(join(dir, "nested")), ["hiss-work-rules.json"]);
	assert.deepEqual(readRulesSync(path), { global: "g", projects: { [resolve("/repo")]: "p" } });
});

test("rules fall back to the legacy store only when the new one is absent", () => {
	const home = workspace();
	const current = rulesPath(home);
	const legacy = join(home, ".dsh", "hiss-rules.json");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	const legacyText = JSON.stringify({ global: "legacy global", projects: { [resolve("/repo")]: "legacy project" } });
	writeFileSync(legacy, legacyText);
	assert.deepEqual(readRulesSync(current), { global: "legacy global", projects: { [resolve("/repo")]: "legacy project" } });
	assert.equal(readFileSync(legacy, "utf8"), legacyText, "reading never rewrites the legacy store");
	writeFileSync(current, JSON.stringify({ global: "new global", projects: {} }));
	assert.deepEqual(readRulesSync(current), { global: "new global", projects: {} }, "the new store wins when both exist");
});

test("the first save after upgrade writes the new store and leaves the legacy store untouched", async () => {
	const home = workspace();
	const current = rulesPath(home);
	const legacy = join(home, ".dsh", "hiss-rules.json");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	const legacyText = JSON.stringify({ global: "legacy global", projects: { [resolve("/repo")]: "legacy project" } });
	writeFileSync(legacy, legacyText);
	const deps = {
		storePath: current,
		readRules: () => readRulesSync(current),
		saveRules: (next) => writeRules(current, next),
		workspaceRegistry: () => ({ get: () => ({ id: "w1", title: "Repo", path: resolve("/repo") }) }),
	};
	const answer = await dispatchRules({ action: "write-rules", scope: "global", content: "new global" }, deps);
	assert.equal(answer.ok, true);
	assert.deepEqual(JSON.parse(readFileSync(current, "utf8")), { global: "new global", projects: { [resolve("/repo")]: "legacy project" } });
	assert.equal(readFileSync(legacy, "utf8"), legacyText, "the legacy store is never modified");
});

test("global text is empty when no rule exists", () => {
	assert.equal(globalRulesText(emptyRules()), "");
	assert.match(globalRulesText({ global: "Always answer in Chinese." }), /Always answer in Chinese\./u);
	assert.match(globalRulesText({ global: "Always answer in Chinese." }), /global rules/u);
});

test("project text uses the longest containing workspace", () => {
	const root = resolve("/repo");
	const nested = resolve("/repo/packages/app");
	const rules = { projects: { [root]: "root rule", [nested]: "nested rule" } };
	assert.deepEqual(projectRuleOf(rules, resolve("/repo/packages/app/src")), { path: nested, text: "nested rule" });
	assert.match(projectRulesText(rules, resolve("/repo/packages/app/src")), /nested rule/u);
	assert.deepEqual(projectRuleOf(rules, resolve("/elsewhere")), undefined);
	assert.equal(projectRulesText(rules, resolve("/elsewhere")), "");
});

test("an empty project rule is not injected", () => {
	const rules = { projects: { [resolve("/repo")]: "   " } };
	assert.equal(projectRulesText(rules, resolve("/repo/src")), "");
});

test("the prompt sections use stable names, order and literal text", () => {
	const sections = ruleSectionDefinitions(() => ({ global: "Global rule", projects: { [resolve("/repo")]: "Project rule" } }));
	assert.deepEqual(sections.map((section) => section.name), [GLOBAL_SECTION, PROJECT_SECTION]);
	assert.deepEqual(sections.map((section) => section.order), [6, 7]);
	assert.equal(sections[0].interpolate, false);
	assert.equal(sections[1].interpolate, false);
	assert.match(sections[0].text(), /Global rule/u);
	assert.match(sections[1].text({ session: { header: { cwd: resolve("/repo/src") } } }), /Project rule/u);
});

test("applyRulesPrompt registers both sections through systemPrompt", () => {
	const calls = { injected: [], sections: [] };
	const effectNames = [];
	const ctx = {
		inject(services, callback) {
			calls.injected.push(services.join(","));
			return callback({
				effect(callback, name) { effectNames.push(name); return callback(); },
				systemPrompt: { section(definition) { calls.sections.push(definition); return () => {}; } },
			});
		},
	};
	applyRulesPrompt(ctx, () => emptyRules());
	assert.deepEqual(calls.injected, ["systemPrompt"]);
	assert.equal(calls.sections.length, 2);
	assert.deepEqual(effectNames, ["hiss-work.rules-prompt"]);
});

function fakeDeps(initial = emptyRules()) {
	const state = { rules: normalizeRules(initial), saved: [] };
	return {
		state,
		storePath: "C:/home/.dsh/hiss-work-rules.json",
		getRules: () => state.rules,
		readRules: () => state.rules,
		async saveRules(next) {
			state.saved.push(next);
			state.rules = normalizeRules(next);
		},
		workspaceRegistry: () => ({
			get(id) {
				return id === "w1" ? { id: "w1", title: "Repo", path: resolve("/repo") } : undefined;
			},
		}),
	};
}

test("workspaceList projects the registry into id, title and path", () => {
	const deps = {
		workspaceRegistry: () => ({
			list: () => [
				{ id: "w1", title: "Repo", path: resolve("/repo") },
				{ id: "w2", title: undefined, path: resolve("/other") },
			],
		}),
	};
	assert.deepEqual(workspaceList(deps), [
		{ id: "w1", title: "Repo", path: resolve("/repo") },
		{ id: "w2", title: "", path: resolve("/other") },
	]);
});

test("workspaceList is empty without a usable registry", () => {
	assert.deepEqual(workspaceList({}), []);
	assert.deepEqual(workspaceList({ workspaceRegistry: () => undefined }), []);
	assert.deepEqual(workspaceList({ workspaceRegistry: () => ({ get() {} }) }), []);
});

test("read-rules returns the global rule", async () => {
	const deps = fakeDeps({ global: "be brief" });
	assert.deepEqual(await dispatchRules({ action: "read-rules", scope: "global" }, deps), {
		ok: true,
		value: { scope: "global", content: "be brief", exists: true, storePath: deps.storePath },
	});
});

test("write-rules updates only the global rule", async () => {
	const deps = fakeDeps({ global: "old", projects: { [resolve("/repo")]: "project" } });
	const answer = await dispatchRules({ action: "write-rules", scope: "global", content: "new" }, deps);
	assert.equal(answer.ok, true);
	assert.equal(deps.state.rules.global, "new");
	assert.equal(deps.state.rules.projects[resolve("/repo")], "project");
});

test("read and write project rules use the resolved workspace path", async () => {
	const deps = fakeDeps({ projects: { [resolve("/repo")]: "project rule" } });
	const read = await dispatchRules({ action: "read-rules", scope: "project", workspaceId: "w1" }, deps);
	assert.equal(read.ok, true);
	assert.equal(read.value.content, "project rule");
	assert.equal(read.value.workspace.path, resolve("/repo"));
	const write = await dispatchRules({ action: "write-rules", scope: "project", workspaceId: "w1", content: "new project" }, deps);
	assert.equal(write.ok, true);
	assert.equal(deps.state.rules.projects[resolve("/repo")], "new project");
});

test("a stored project key with another spelling is still edited in place", async () => {
	const base = resolve("/mixed");
	const stored = base + sep;
	const deps = fakeDeps({ projects: { [stored]: "old" } });
	deps.workspaceRegistry = () => ({ get: () => ({ id: "w1", title: "Repo", path: base }) });
	const read = await dispatchRules({ action: "read-rules", scope: "project", workspaceId: "w1" }, deps);
	assert.equal(read.ok, true);
	assert.equal(read.value.content, "old", "the editor reads the rule the matcher would inject");
	const write = await dispatchRules({ action: "write-rules", scope: "project", workspaceId: "w1", content: "new" }, deps);
	assert.equal(write.ok, true);
	assert.deepEqual(Object.keys(deps.state.rules.projects), [stored], "the existing key is updated instead of duplicated");
	assert.equal(deps.state.rules.projects[stored], "new");
});

test("an empty project rule removes the key", async () => {
	const deps = fakeDeps({ projects: { [resolve("/repo")]: "project" } });
	const answer = await dispatchRules({ action: "write-rules", scope: "project", workspaceId: "w1", content: "  " }, deps);
	assert.equal(answer.ok, true);
	assert.equal(Object.hasOwn(deps.state.rules.projects, resolve("/repo")), false);
});

test("unknown scopes, missing workspaces and oversized content are refused", async () => {
	const deps = fakeDeps();
	assert.equal((await dispatchRules({ action: "read-rules", scope: "nope" }, deps)).error.code, "invalid-scope");
	assert.equal((await dispatchRules({ action: "read-rules", scope: "project" }, deps)).error.code, "workspace-required");
	assert.equal((await dispatchRules({ action: "read-rules", scope: "project", workspaceId: "missing" }, deps)).error.code, "workspace-not-found");
	assert.equal((await dispatchRules({ action: "write-rules", scope: "global", content: 3 }, deps)).error.code, "invalid-content");
	assert.equal((await dispatchRules({ action: "write-rules", scope: "global", content: "x".repeat(MAX_RULE_BYTES + 1) }, deps)).error.code, "too-large");
	assert.equal(deps.state.saved.length, 0);
});

test("a failed save is answered, never thrown", async () => {
	const deps = fakeDeps();
	deps.saveRules = async () => { throw new Error("disk full"); };
	const answer = await dispatchRules({ action: "write-rules", scope: "global", content: "x" }, deps);
	assert.equal(answer.ok, false);
	assert.equal(answer.error.code, "write-failed");
	assert.match(answer.error.message, /disk full/u);
});

test("a missing workspace registry is a readable refusal", async () => {
	const deps = fakeDeps();
	deps.workspaceRegistry = () => undefined;
	const answer = await dispatchRules({ action: "read-rules", scope: "project", workspaceId: "w1" }, deps);
	assert.equal(answer.ok, false);
	assert.equal(answer.error.code, "workspace-unavailable");
});

test("a write merges the fresh store, not a stale prompt-cache getRules", async () => {
	const deps = fakeDeps({ projects: { [resolve("/repo")]: "project" } });
	const fresh = { global: "saved by the other DSH process", projects: { [resolve("/repo")]: "project" } };
	deps.getRules = () => ({ global: "", projects: { [resolve("/repo")]: "project" } });
	deps.readRules = () => fresh;
	const answer = await dispatchRules({ action: "write-rules", scope: "project", workspaceId: "w1", content: "new project" }, deps);
	assert.equal(answer.ok, true);
	assert.equal(deps.state.rules.global, "saved by the other DSH process");
	assert.equal(deps.state.rules.projects[resolve("/repo")], "new project");
});
