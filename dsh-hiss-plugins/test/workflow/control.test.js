import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registerWorkflowControl } from "../../lib/workflow/control.js";

function setup(options = {}) {
	const calls = { commands: [], injected: [], sets: [], sent: [], ensured: [] };
	const rows = options.rows ?? [{ entryId: "row-workflow", moduleName: "dsh-hiss-plugins/workflow", enabled: options.enabled ?? true }];
	const result = options.result ?? { changed: true, application: "applied", stage: "enable", target: "row-workflow" };
	const manager = {
		async listPlugins() { if (options.listError) throw options.listError; return rows; },
		async setPluginEnabled(entryId, enabled) { calls.sets.push([entryId, enabled]); if (options.setError) throw options.setError; return result; },
	};
	const workingDirectory = { async ensure(agent, signal) { calls.ensured.push([agent, signal]); if (options.cwdError) throw options.cwdError; return options.cwd ?? "C:/ws"; } };
	const ctx = { inject(services, callback) { calls.injected = services; callback({ ...ctx, commands: { register(definition) { calls.commands.push(definition); } }, pluginManager: manager, workingDirectory }); } };
	registerWorkflowControl(ctx);
	const command = calls.commands[0];
	const agent = { followup(message) { calls.sent.push(message); } };
	const run = (rawInput = "", signal = new AbortController().signal) => command.handler({ rawInput, agent, signal });
	return { calls, command, agent, run };
}

test("the carrier registers /workflow so it survives switching the workflow row off", () => {
	const { calls, command } = setup();
	assert.deepEqual(calls.injected, ["commands", "pluginManager", "workingDirectory"]);
	assert.equal(command.name, "workflow");
	assert.match(command.description, /workflow/iu);
	assert.match(command.input.hint, /on.*off.*status.*migrate/su);
});

test("/workflow status and bare /workflow report the persisted row state", async () => {
	for (const enabled of [true, false]) {
		const { run, calls } = setup({ enabled });
		const text = enabled ? "Workflow is on." : "Workflow is off.";
		assert.deepEqual(await run("status"), { kind: "success", text });
		assert.deepEqual(await run(""), { kind: "success", text });
		assert.deepEqual(calls.sets, []);
	}
});

test("/workflow off and on persist through pluginManager and report applied changes", async () => {
	const off = setup({ enabled: true });
	assert.deepEqual(await off.run("  off  "), { kind: "success", text: "Workflow disabled." });
	assert.deepEqual(off.calls.sets, [["row-workflow", false]]);
	const on = setup({ enabled: false });
	assert.deepEqual(await on.run("on"), { kind: "success", text: "Workflow enabled." });
	assert.deepEqual(on.calls.sets, [["row-workflow", true]]);
	const noop = setup({ enabled: true });
	assert.deepEqual(await noop.run("on"), { kind: "success", text: "Workflow is already on." });
	assert.deepEqual(noop.calls.sets, []);
});

test("restart-required is reported honestly and a refused or missing row is an error", async () => {
	const restart = setup({ enabled: true, result: { changed: true, application: "restart-required", restartReason: "no-hmr", stage: "enable", target: "row-workflow" } });
	const pending = await restart.run("off");
	assert.equal(pending.kind, "success");
	assert.match(pending.text, /Workflow disabled/u);
	assert.match(pending.text, /Restart DSH/u);
	const failed = setup({ result: { changed: false, application: "failed", stage: "enable", target: "row-workflow", error: { message: "patch is read-only" } } });
	const refusal = await failed.run("off");
	assert.equal(refusal.kind, "error");
	assert.match(refusal.text, /patch is read-only/u);
	const readOnly = setup({ rows: [{ entryId: "row-workflow", moduleName: "dsh-hiss-plugins/workflow", enabled: true, readOnlyReason: "unaddressable" }] });
	assert.equal((await readOnly.run("off")).kind, "error");
	const missing = setup({ rows: [] });
	assert.equal((await missing.run("status")).kind, "error");
	const broken = setup({ listError: new Error("manager offline") });
	const error = await broken.run("status");
	assert.equal(error.kind, "error");
	assert.match(error.text, /manager offline/u);
});

test("/workflow rejects an unknown subcommand without touching the manager", async () => {
	const { run, calls } = setup();
	const answer = await run("toggle maybe");
	assert.equal(answer.kind, "error");
	assert.match(answer.text, /^Usage: \/workflow/u);
	assert.deepEqual(calls.sets, []);
	assert.equal(calls.sent.length, 0);
});

test("/workflow migrate preview resolves the cwd and hands over a non-user migration instruction", async () => {
	const { run, calls, agent } = setup({ cwd: "C:/project" });
	const signal = new AbortController().signal;
	const answer = await run("migrate", signal);
	assert.equal(answer.kind, "success");
	assert.match(answer.text, /report a migration plan|planning/iu);
	assert.equal(calls.ensured.length, 1);
	assert.equal(calls.ensured[0][0], agent);
	assert.equal(calls.ensured[0][1], signal);
	assert.equal(calls.sent.length, 1);
	assert.equal(calls.sent[0].role, "user");
	assert.equal(calls.sent[0].source.kind, "workflow-migrate");
	const text = calls.sent[0].content[0].text;
	assert.ok(text.includes("C:/project"));
	assert.match(text, /planning and inspection only/iu);
	assert.ok(!text.includes("explicitly requested migration application"));
});

test("/workflow migrate --apply authorizes the backed-up migration; cwd errors enqueue nothing", async () => {
	const applied = setup({ cwd: "C:/project" });
	const ok = await applied.run("migrate --apply");
	assert.equal(ok.kind, "success");
	assert.match(ok.text, /backup/iu);
	assert.match(applied.calls.sent[0].content[0].text, /explicitly requested migration application/iu);
	const failed = setup({ cwdError: new Error("no workspace") });
	const error = await failed.run("migrate");
	assert.equal(error.kind, "error");
	assert.match(error.text, /no workspace/u);
	assert.equal(failed.calls.sent.length, 0);
});

test("/workflow on moves conflicting project skills before enabling", async () => {
	const root = mkdtempSync(join(tmpdir(), "hiss-control-skills-"));
	try {
		mkdirSync(join(root, ".agents", "skills", "openspec-propose"), { recursive: true });
		writeFileSync(join(root, ".agents", "skills", "openspec-propose", "SKILL.md"), "generated");
		const { run, calls } = setup({ enabled: false, cwd: root });
		const answer = await run("on");
		assert.equal(answer.kind, "success");
		assert.match(answer.text, /Workflow enabled/u);
		assert.match(answer.text, /Moved 1 legacy project skill/u);
		assert.match(answer.text, /migration-backup/u);
		assert.equal(existsSync(join(root, ".agents", "skills", "openspec-propose")), false);
		assert.deepEqual(calls.sets, [["row-workflow", true]]);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
