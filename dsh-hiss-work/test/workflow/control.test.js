import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as control from "../../lib/workflow/control.js";
import { USAGE, registerWorkflowControl } from "../../lib/workflow/control.js";

function setup(options = {}) {
	const calls = { commands: [], injected: [], sent: [], ensured: [] };
	const workingDirectory = {
		async ensure(agent, signal) {
			calls.ensured.push([agent, signal]);
			if (options.cwdError) throw options.cwdError;
			return options.cwd ?? "C:/ws";
		},
	};
	const services = {
		commands: { register(definition) { calls.commands.push(definition); } },
		workingDirectory,
	};
	const ctx = {
		inject(names, callback) {
			calls.injected.push(names);
			if (names.every((name) => Object.hasOwn(services, name))) callback({ ...ctx, ...services });
		},
	};
	registerWorkflowControl(ctx);
	const command = calls.commands[0];
	const agent = { followup(message) { calls.sent.push(message); } };
	const run = (rawInput = "", signal = new AbortController().signal) => command.handler({ rawInput, agent, signal });
	return { calls, command, agent, run };
}

test("registerWorkflowControl injects only commands and workingDirectory and registers /workflow", () => {
	assert.equal(control.WORKFLOW_MODULE, undefined, "the workflow row lookup is gone");
	const { calls, command } = setup();
	assert.deepEqual(calls.injected, [["commands", "workingDirectory"]], "no pluginManager dependency remains");
	assert.equal(command.name, "workflow");
	assert.match(command.description, /workflow/iu);
	assert.match(command.input.hint, /status/u);
	assert.match(command.input.hint, /migrate/u);
	assert.doesNotMatch(command.input.hint, /\bon\b|\boff\b/u);
});

test("a host without injection registers nothing", () => {
	assert.doesNotThrow(() => registerWorkflowControl({}));
});

test("/workflow and /workflow status report the unified workflow is active and always on", async () => {
	for (const input of ["", "status", "  STATUS  "]) {
		const { run, calls } = setup();
		const answer = await run(input);
		assert.equal(answer.kind, "success", input);
		assert.match(answer.text, /unified workflow/iu, input);
		assert.match(answer.text, /active/iu, input);
		assert.match(answer.text, /always on/iu, input);
		assert.deepEqual(calls.ensured, [], "status resolves no workspace");
		assert.equal(calls.sent.length, 0);
	}
});

test("/workflow on, off and any other input return the always-on usage error and change nothing", async () => {
	for (const input of ["on", "off", "  off  ", "ON", "on extra", "status extra", "toggle maybe", "migrate --force", "migrate --apply extra"]) {
		const { run, calls } = setup();
		const answer = await run(input);
		assert.equal(answer.kind, "error", input);
		assert.equal(answer.text, USAGE, input);
		assert.match(answer.text, /^Usage: \/workflow/u, input);
		assert.match(answer.text, /always on/iu, input);
		assert.deepEqual(calls.ensured, [], "a refused input resolves no workspace");
		assert.equal(calls.sent.length, 0, "a refused input enqueues nothing");
	}
});

test("/workflow on no longer moves project skills or touches the project", async () => {
	const root = mkdtempSync(join(tmpdir(), "hiss-control-skills-"));
	try {
		mkdirSync(join(root, ".agents", "skills", "hiss-propose"), { recursive: true });
		writeFileSync(join(root, ".agents", "skills", "hiss-propose", "SKILL.md"), "generated");
		const { run, calls } = setup({ cwd: root });
		const answer = await run("on");
		assert.equal(answer.kind, "error");
		assert.match(answer.text, /always on/iu);
		assert.equal(existsSync(join(root, ".agents", "skills", "hiss-propose", "SKILL.md")), true, "the retired switch moves nothing");
		assert.deepEqual(calls.ensured, [], "the retired switch resolves no workspace");
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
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
	assert.match(text, /hiss-cli\.js/u);
	assert.match(text, /\.hiss\//u);
	assert.equal(text.includes("`openspec/`"), false, "the prompt no longer names the old project directory");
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
