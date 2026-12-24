import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	SETTING_KEYS,
	DEFAULT_SUBAGENT_REPORT_RATIO,
	emptySettings,
	isSubagentName,
	normalizeSettings,
	normalizeSubagents,
	notifySettingsChange,
	onSettingsChange,
	readSettings,
	readSettingsSync,
	reportRatioOf,
	settingsPath,
	subagentsError,
	withSetting,
	writeSettings,
} from "../../lib/setup/settings.js";

const dirs = [];
function workspace() {
	const dir = mkdtempSync(join(tmpdir(), "hiss-setup-"));
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

const reviewer = { name: "reviewer", model: null, tools: "read-only", description: "Review code changes.", prompt: "Be rigorous." };
const tester = { name: "tester", model: { provider: "p", model: "m" }, tools: "read-write-web", description: "Run tests.", prompt: "" };

test("initialization defaults to off with no configured Subagents", () => {
	assert.deepEqual(SETTING_KEYS, ["initMode", "subagentReportRatio", "subagents", "conventionalCommits", "keepAChangelog", "autoAgentsMd"]);
	assert.deepEqual(emptySettings(), { initMode: "off", subagents: [], conventionalCommits: true, keepAChangelog: true, autoAgentsMd: true });
});

test("add-on switches default to true and normalize only booleans", () => {
	for (const raw of [undefined, null, "false", 0, 1, [], {}]) {
		const normalized = normalizeSettings({ conventionalCommits: raw, keepAChangelog: raw, autoAgentsMd: raw });
		assert.equal(normalized.conventionalCommits, true, `${String(raw)} reads as on`);
		assert.equal(normalized.keepAChangelog, true, `${String(raw)} reads as on`);
		assert.equal(normalized.autoAgentsMd, true, `${String(raw)} reads as on`);
	}
	const off = normalizeSettings({ conventionalCommits: false, keepAChangelog: false, autoAgentsMd: false });
	assert.equal(off.conventionalCommits, false);
	assert.equal(off.keepAChangelog, false);
	assert.equal(off.autoAgentsMd, false);
	const mixed = normalizeSettings({ conventionalCommits: false, keepAChangelog: true, autoAgentsMd: false });
	assert.equal(mixed.conventionalCommits, false);
	assert.equal(mixed.keepAChangelog, true);
	assert.equal(mixed.autoAgentsMd, false);
	assert.equal(normalizeSettings({ conventionalCommits: false }).autoAgentsMd, true, "a document lacking autoAgentsMd reads as on");
});

test("the Subagent report ratio defaults to 80 and accepts only whole percentages", () => {
	assert.equal(DEFAULT_SUBAGENT_REPORT_RATIO, 80);
	assert.equal(reportRatioOf(emptySettings()), 80);
	for (const raw of [0, 101, 80.5, "80", null, true]) {
		const normalized = normalizeSettings({ initMode: "smart", subagentReportRatio: raw });
		assert.deepEqual(normalized, { ...emptySettings(), initMode: "smart" }, `${JSON.stringify(raw)} is dropped`);
		assert.equal(reportRatioOf(normalized), 80);
	}
	for (const value of [1, 50, 80, 100]) {
		const normalized = normalizeSettings({ subagentReportRatio: value });
		assert.equal(normalized.subagentReportRatio, value);
		assert.equal(reportRatioOf(normalized), value);
	}
});

test("normalization accepts only the three modes", () => {
	for (const initMode of ["always", "smart", "off"]) {
		assert.deepEqual(normalizeSettings({ initMode, extra: true }), { ...emptySettings(), initMode });
	}
	for (const raw of [null, "nope", {}, { initMode: "auto" }, { initMode: true }, { autoInitOpenspec: true }, { autoInitCodegraph: true }]) {
		assert.deepEqual(normalizeSettings(raw), emptySettings());
	}
});

test("Subagent names accept the runtime naming rule", () => {
	assert.equal(isSubagentName("reviewer"), true);
	assert.equal(isSubagentName("code-reviewer-2"), true);
	for (const value of ["", "lead", "Reviewer", "-bad", "a".repeat(33), "a_b", "1abc"]) {
		assert.equal(isSubagentName(value), false, `${JSON.stringify(value)} is rejected`);
	}
});

test("normalization trims valid profiles and drops invalid or duplicate entries", () => {
	assert.deepEqual(normalizeSettings({
		initMode: "smart",
		subagents: [
			{ name: " reviewer ", model: { provider: " p ", model: " m " }, tools: "read-only-web", description: " Review\ncode  changes. ", prompt: " Be rigorous.\n", extra: true },
			{ name: "reviewer", description: "Duplicate name.", prompt: "" },
			{ name: "tester", model: null, tools: "bogus", description: "Run tests.", prompt: "" },
			{ name: "Bad", description: "Invalid name.", prompt: "" },
			{ name: "lead", description: "Reserved name.", prompt: "" },
			{ name: "empty-description", model: null, description: "   ", prompt: "x" },
			{ name: "bad-model", model: { provider: "", model: "m" }, description: "Incomplete model.", prompt: "" },
		],
		subagentName: "old-single-name",
		subagentPrompt: "old single prompt",
	}), {
		...emptySettings(),
		initMode: "smart",
		subagents: [
			{ name: "reviewer", model: { provider: "p", model: "m" }, tools: "read-only-web", description: "Review code changes.", prompt: "Be rigorous." },
			{ name: "tester", model: null, tools: "all", description: "Run tests.", prompt: "" },
			{ name: "bad-model", model: null, tools: "all", description: "Incomplete model.", prompt: "" },
		],
	});
	assert.deepEqual(normalizeSubagents("not an array"), []);
});

test("legacy single-Subagent fields are ignored rather than failing the document", () => {
	assert.deepEqual(normalizeSettings({ initMode: "smart", subagentName: "reviewer", subagentPrompt: "Be brief." }), { ...emptySettings(), initMode: "smart" });
});

test("legacy switches migrate to always only when both were enabled", () => {
	assert.deepEqual(normalizeSettings({ autoInitOpenspec: true, autoInitCodegraph: true }), { ...emptySettings(), initMode: "always" });
	assert.deepEqual(normalizeSettings({ autoInitOpenspec: true, autoInitCodegraph: false }), emptySettings());
	assert.deepEqual(normalizeSettings({ autoInitOpenspec: false, autoInitCodegraph: true }), emptySettings());
	assert.deepEqual(normalizeSettings({ autoInitOpenspec: false, autoInitCodegraph: false }), emptySettings());
});

test("a valid new mode wins over legacy switches", () => {
	assert.deepEqual(normalizeSettings({ initMode: "smart", autoInitOpenspec: true, autoInitCodegraph: true }), { ...emptySettings(), initMode: "smart" });
	assert.deepEqual(normalizeSettings({ initMode: "off", autoInitOpenspec: true, autoInitCodegraph: true }), emptySettings());
	assert.deepEqual(normalizeSettings({ initMode: "auto", autoInitOpenspec: true, autoInitCodegraph: true }), { ...emptySettings(), initMode: "always" });
});

test("withSetting copies and accepts valid modes and whole profile lists", () => {
	const current = emptySettings();
	current.initMode = "always";
	assert.deepEqual(withSetting(current, "initMode", "smart"), { ...emptySettings(), initMode: "smart" });
	assert.equal(current.initMode, "always", "the input is never mutated");
	assert.deepEqual(withSetting(current, "autoInitCodegraph", true), current);
	assert.deepEqual(withSetting(current, "unknown", "off"), current);
	assert.deepEqual(withSetting(current, "initMode", true), current);
	assert.deepEqual(withSetting(current, "initMode", "auto"), current);
	assert.deepEqual(withSetting(current, "subagents", [reviewer, tester]), { ...emptySettings(), initMode: "always", subagents: [reviewer, tester] });
	assert.deepEqual(withSetting(current, "subagents", [{ name: "reviewer", description: "", prompt: "" }]), current, "invalid lists leave the saved value alone");
	assert.deepEqual(withSetting(current, "subagents", "nope"), current);
	assert.deepEqual(withSetting({ ...current, subagents: [reviewer] }, "subagents", []), current);
});

test("withSetting accepts valid report ratios and preserves existing ones", () => {
	for (const value of [1, 37, 80, 100]) {
		assert.equal(withSetting(emptySettings(), "subagentReportRatio", value).subagentReportRatio, value);
	}
	const current = { ...emptySettings(), initMode: "always", subagentReportRatio: 65 };
	for (const value of [0, 101, 80.5, "80", null]) {
		assert.deepEqual(withSetting(current, "subagentReportRatio", value), current, `${JSON.stringify(value)} leaves the saved ratio alone`);
	}
	assert.equal(withSetting(current, "subagents", []).subagentReportRatio, 65, "other writes preserve the saved ratio");
});

test("withSetting accepts boolean add-on switches and preserves the others", () => {
	const current = { ...emptySettings(), conventionalCommits: true, keepAChangelog: true, autoAgentsMd: true };
	assert.equal(withSetting(current, "conventionalCommits", false).conventionalCommits, false);
	assert.equal(withSetting(current, "conventionalCommits", false).keepAChangelog, true);
	assert.equal(withSetting(current, "conventionalCommits", false).autoAgentsMd, true);
	assert.equal(withSetting(current, "keepAChangelog", false).keepAChangelog, false);
	assert.equal(withSetting(current, "keepAChangelog", false).conventionalCommits, true);
	assert.equal(withSetting(current, "keepAChangelog", false).autoAgentsMd, true);
	assert.equal(withSetting(current, "autoAgentsMd", false).autoAgentsMd, false);
	assert.equal(withSetting(current, "autoAgentsMd", false).conventionalCommits, true);
	assert.equal(withSetting(current, "autoAgentsMd", false).keepAChangelog, true);
	assert.equal(withSetting({ ...current, keepAChangelog: false }, "keepAChangelog", true).keepAChangelog, true);
	assert.equal(withSetting({ ...current, autoAgentsMd: false }, "autoAgentsMd", true).autoAgentsMd, true);
	const off = { ...emptySettings(), conventionalCommits: false, keepAChangelog: false, autoAgentsMd: false, subagentReportRatio: 65 };
	const ratioWrite = withSetting(off, "subagentReportRatio", 50);
	assert.equal(ratioWrite.conventionalCommits, false);
	assert.equal(ratioWrite.keepAChangelog, false);
	assert.equal(ratioWrite.autoAgentsMd, false);
	const legacy = withSetting({ initMode: "smart" }, "initMode", "off");
	assert.equal(legacy.autoAgentsMd, true, "writing a document lacking autoAgentsMd keeps it on");
	const keep = withSetting({ ...current, autoAgentsMd: false }, "conventionalCommits", false);
	assert.equal(keep.autoAgentsMd, false, "another write preserves a stored false");
	for (const value of ["false", "true", 0, 1, null, undefined, {}, []]) {
		assert.deepEqual(withSetting(current, "conventionalCommits", value), current, `${String(value)} leaves conventionalCommits alone`);
		assert.deepEqual(withSetting(current, "keepAChangelog", value), current, `${String(value)} leaves keepAChangelog alone`);
		assert.deepEqual(withSetting(current, "autoAgentsMd", value), current, `${String(value)} leaves autoAgentsMd alone`);
	}
});

test("subagentsError rejects malformed lists, names, descriptions, and models", () => {
	assert.equal(subagentsError([reviewer, tester]), undefined);
	assert.equal(subagentsError([]), undefined);
	for (const value of [
		"nope",
		[null],
		[{ name: "reviewer", description: "x", prompt: "" }].map((item) => ({ ...item, name: "lead" })),
		[reviewer, reviewer],
		[{ name: "reviewer", description: "  ", prompt: "" }],
		[{ name: "reviewer", description: "x", prompt: 5 }],
		[{ name: "reviewer", description: "x", prompt: "", model: { provider: "p" } }],
		[{ name: "reviewer", description: "x", prompt: "", model: { provider: "", model: "m" } }],
		[{ name: "reviewer", description: "x", prompt: "", model: "route" }],
		[{ name: "reviewer", description: "x", prompt: "", tools: "root" }],
	]) {
		assert.equal(typeof subagentsError(value), "string", `${JSON.stringify(value)} is refused`);
	}
});

test("the settings path lives under the harness home", () => {
	assert.equal(settingsPath("C:/home"), join("C:/home", ".dsh", "hiss-work.json"));
});

test("a missing or corrupt document reads as off", async () => {
	const dir = workspace();
	assert.deepEqual(await readSettings(join(dir, "missing.json")), emptySettings());
	const bad = join(dir, "bad.json");
	writeFileSync(bad, "{not json");
	assert.deepEqual(await readSettings(bad), emptySettings());
	assert.equal((await readSettings(bad)).conventionalCommits, true);
	assert.equal((await readSettings(bad)).keepAChangelog, true);
	assert.equal((await readSettings(bad)).autoAgentsMd, true);
	assert.equal(readSettingsSync(bad).conventionalCommits, true);
	assert.equal(readSettingsSync(bad).keepAChangelog, true);
	assert.equal(readSettingsSync(bad).autoAgentsMd, true);
});

test("an invalid stored autoAgentsMd reads as on and a stored false stays off", async () => {
	const dir = workspace();
	const path = join(dir, "agents-md.json");
	for (const raw of ["yes", "false", 0, 1, null, {}, []]) {
		writeFileSync(path, JSON.stringify({ autoAgentsMd: raw, initMode: "smart" }));
		assert.equal((await readSettings(path)).autoAgentsMd, true, `${JSON.stringify(raw)} reads as on`);
		assert.equal(readSettingsSync(path).autoAgentsMd, true, `${JSON.stringify(raw)} reads as on`);
	}
	writeFileSync(path, JSON.stringify({ autoAgentsMd: false }));
	assert.equal((await readSettings(path)).autoAgentsMd, false);
	assert.equal(readSettingsSync(path).autoAgentsMd, false);
});

test("an unknown stored mode reads as off", async () => {
	const dir = workspace();
	const path = join(dir, "unknown-mode.json");
	writeFileSync(path, JSON.stringify({ initMode: "corrupt", subagents: [reviewer] }));
	assert.equal((await readSettings(path)).initMode, "off");
	assert.equal(readSettingsSync(path).initMode, "off");
});

test("settings fall back to the legacy document only when the new one is absent", async () => {
	const home = workspace();
	const current = settingsPath(home);
	const legacy = join(home, ".dsh", "hiss-plugins.json");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	const legacyText = JSON.stringify({ initMode: "smart", subagentReportRatio: 65, subagents: [reviewer] });
	writeFileSync(legacy, legacyText);
	assert.deepEqual(await readSettings(current), { ...emptySettings(), initMode: "smart", subagentReportRatio: 65, subagents: [reviewer] });
	assert.deepEqual(readSettingsSync(current), { ...emptySettings(), initMode: "smart", subagentReportRatio: 65, subagents: [reviewer] });
	assert.equal(readFileSync(legacy, "utf8"), legacyText, "reading never rewrites the legacy file");

	writeFileSync(current, JSON.stringify({ initMode: "off", subagents: [tester] }));
	assert.deepEqual(await readSettings(current), { ...emptySettings(), initMode: "off", subagents: [tester] }, "the new document wins when both exist");
	assert.deepEqual(readSettingsSync(current), { ...emptySettings(), initMode: "off", subagents: [tester] });
});

test("legacy documents default missing convention switches to true and keep stored booleans", async () => {
	const home = workspace();
	const current = settingsPath(home);
	const legacy = join(home, ".dsh", "hiss-plugins.json");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	writeFileSync(legacy, JSON.stringify({ initMode: "smart" }));
	assert.equal((await readSettings(current)).conventionalCommits, true);
	assert.equal((await readSettings(current)).keepAChangelog, true);
	assert.equal((await readSettings(current)).autoAgentsMd, true);
	assert.equal(readSettingsSync(current).conventionalCommits, true);
	assert.equal(readSettingsSync(current).keepAChangelog, true);
	assert.equal(readSettingsSync(current).autoAgentsMd, true);
	writeFileSync(legacy, JSON.stringify({ conventionalCommits: false, autoAgentsMd: false }));
	assert.equal((await readSettings(current)).conventionalCommits, false);
	assert.equal((await readSettings(current)).keepAChangelog, true);
	assert.equal((await readSettings(current)).autoAgentsMd, false);
	assert.equal(readSettingsSync(current).conventionalCommits, false);
	assert.equal(readSettingsSync(current).keepAChangelog, true);
	assert.equal(readSettingsSync(current).autoAgentsMd, false);
});

test("the first save after upgrade writes the new file and leaves the legacy document untouched", async () => {
	const home = workspace();
	const current = settingsPath(home);
	const legacy = join(home, ".dsh", "hiss-plugins.json");
	mkdirSync(join(home, ".dsh"), { recursive: true });
	const legacyText = JSON.stringify({ initMode: "always", subagentReportRatio: 65, subagents: [reviewer] });
	writeFileSync(legacy, legacyText);
	const next = withSetting(await readSettings(current), "subagents", [reviewer, tester]);
	await writeSettings(current, next);
	assert.deepEqual(JSON.parse(readFileSync(current, "utf8")), { ...emptySettings(), initMode: "always", subagentReportRatio: 65, subagents: [reviewer, tester] });
	assert.equal(readFileSync(legacy, "utf8"), legacyText, "the legacy document is never modified");
});

test("a legacy document with both former switches reads as always", async () => {
	const home = workspace();
	const current = settingsPath(home);
	mkdirSync(join(home, ".dsh"), { recursive: true });
	writeFileSync(join(home, ".dsh", "hiss-plugins.json"), JSON.stringify({ autoInitOpenspec: true, autoInitCodegraph: true }));
	assert.deepEqual(await readSettings(current), { ...emptySettings(), initMode: "always" });
	assert.deepEqual(readSettingsSync(current), { ...emptySettings(), initMode: "always" });
});

test("legacy files read through migration without being rewritten", async () => {
	const dir = workspace();
	const bothOn = join(dir, "both-on.json");
	const legacy = JSON.stringify({ autoInitOpenspec: true, autoInitCodegraph: true });
	writeFileSync(bothOn, legacy);
	assert.deepEqual(await readSettings(bothOn), { ...emptySettings(), initMode: "always" });
	assert.equal(readFileSync(bothOn, "utf8"), legacy);
	const mixed = join(dir, "mixed.json");
	writeFileSync(mixed, JSON.stringify({ autoInitOpenspec: true, autoInitCodegraph: false }));
	assert.deepEqual(await readSettings(mixed), emptySettings());
});

test("a failed write leaves no temporary file behind", async () => {
	const dir = workspace();
	const path = join(dir, "settings.json");
	mkdirSync(path);
	await assert.rejects(() => writeSettings(path, { initMode: "always" }));
	assert.deepEqual(readdirSync(dir).filter((name) => name.endsWith(".tmp")), []);
});

test("a write round-trips only the known settings through normalization", async () => {
	const dir = workspace();
	const path = join(dir, "nested", "hiss-work.json");
	await writeSettings(path, {
		initMode: "smart",
		subagents: [reviewer, { name: "Bad" }, tester],
		autoInitOpenspec: true,
		autoInitCodegraph: true,
		extra: 1,
	});
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), initMode: "smart", subagents: [reviewer, tester] });
	assert.deepEqual(await readSettings(path), { ...emptySettings(), initMode: "smart", subagents: [reviewer, tester] });
	await writeSettings(path, { autoInitOpenspec: true, autoInitCodegraph: true });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), initMode: "always" });
});

test("a valid report ratio round-trips through the settings document", async () => {
	const path = join(workspace(), "ratio.json");
	await writeSettings(path, { initMode: "smart", subagentReportRatio: 65, subagents: [reviewer] });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), initMode: "smart", subagentReportRatio: 65, subagents: [reviewer] });
	assert.equal(reportRatioOf(await readSettings(path)), 65);
});

test("convention switches round-trip through the settings document", async () => {
	const path = join(workspace(), "conventions.json");
	await writeSettings(path, { conventionalCommits: false, keepAChangelog: true });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), conventionalCommits: false, keepAChangelog: true });
	assert.deepEqual(await readSettings(path), { ...emptySettings(), conventionalCommits: false, keepAChangelog: true });
	await writeSettings(path, { ...(await readSettings(path)), keepAChangelog: false });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), conventionalCommits: false, keepAChangelog: false });
});

test("autoAgentsMd round-trips through the settings document", async () => {
	const path = join(workspace(), "agents-md.json");
	await writeSettings(path, { initMode: "smart", autoAgentsMd: false });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), initMode: "smart", autoAgentsMd: false });
	assert.deepEqual(await readSettings(path), { ...emptySettings(), initMode: "smart", autoAgentsMd: false });
	await writeSettings(path, { ...(await readSettings(path)), autoAgentsMd: true });
	assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { ...emptySettings(), initMode: "smart", autoAgentsMd: true });
	await writeSettings(path, { initMode: "smart" });
	assert.equal(JSON.parse(readFileSync(path, "utf8")).autoAgentsMd, true, "a document lacking the key writes the default");
});

test("settings change listeners run synchronously and can unsubscribe", () => {
	const seen = [];
	const unsubscribe = onSettingsChange((settings) => seen.push(settings));
	const settings = { ...emptySettings(), conventionalCommits: false };
	notifySettingsChange(settings);
	assert.deepEqual(seen, [settings]);
	unsubscribe();
	unsubscribe();
	notifySettingsChange({ ...settings, keepAChangelog: false });
	assert.deepEqual(seen, [settings], "an unsubscribed listener is not called again");
});

test("a throwing settings listener is swallowed and later listeners still run", () => {
	const seen = [];
	const unsubscribeThrowing = onSettingsChange(() => {
		throw new Error("listener failed");
	});
	const unsubscribeRecording = onSettingsChange((settings) => seen.push(settings));
	try {
		const settings = { ...emptySettings(), keepAChangelog: false };
		assert.doesNotThrow(() => notifySettingsChange(settings));
		assert.deepEqual(seen, [settings]);
	} finally {
		unsubscribeThrowing();
		unsubscribeRecording();
	}
});
