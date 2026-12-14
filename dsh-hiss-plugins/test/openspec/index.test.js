/**
 * The openspec row's contract: one adoption section, one command, and the
 * detection that decides which text the row ships. The fake host is narrow on
 * purpose — a row that reached for a shell or a skills service would throw here
 * instead of passing silently.
 * @module dsh-hiss-plugins/test/openspec
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { apply, inject, name } from "../../lib/openspec/index.js";
import { INSTALL_COMMAND } from "../../lib/openspec/prompt.js";

/** The executable name the host platform's detection finds in a fixture directory. */
const CLI_NAME = process.platform === "win32" ? "openspec.cmd" : "openspec";

/** A directory that holds a fake CLI. */
function cliDirectory() {
	const dir = mkdtempSync(join(tmpdir(), "hiss-openspec-cli-"));
	writeFileSync(join(dir, CLI_NAME), "");
	return dir;
}

/** A directory without a CLI. */
function emptyDirectory() {
	return mkdtempSync(join(tmpdir(), "hiss-openspec-empty-"));
}

/** Run one test with PATH pinned to one directory, restoring it afterwards. */
function withPath(dir, run) {
	const previous = process.env.PATH;
	process.env.PATH = dir;
	try {
		return run();
	} finally {
		if (previous === undefined) delete process.env.PATH;
		else process.env.PATH = previous;
	}
}

/** A fake host plus the calls it recorded. */
function makeContext() {
	const calls = { sections: [], commands: [] };
	return {
		calls,
		ctx: {
			systemPrompt: {
				section(registration) {
					calls.sections.push(registration);
				},
			},
			commands: {
				register(definition) {
					calls.commands.push(definition);
				},
			},
		},
	};
}

/** The agent seam the command uses. */
function makeAgent() {
	const sent = [];
	return { sent, agent: { followup: (message) => { sent.push(message); } } };
}

const dirs = [];
function fixture(make) {
	const dir = make();
	dirs.push(dir);
	return dir;
}
test.after(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

test("the row declares the two services it consumes", () => {
	assert.equal(name, "openspec");
	assert.deepEqual(inject, ["commands", "systemPrompt"]);
});

test("apply registers one adoption section and the /openspec command", () => {
	withPath(fixture(emptyDirectory), () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		assert.equal(calls.sections.length, 1);
		assert.equal(calls.sections[0].name, "openspec:adoption");
		assert.equal(calls.sections[0].order, 5);
		assert.equal(typeof calls.sections[0].text, "function", "the section re-detects instead of freezing a load-time snapshot");
		assert.equal(calls.commands.length, 1);
		assert.equal(calls.commands[0].name, "openspec");
		assert.match(calls.commands[0].description, /openspec CLI/u);
		assert.deepEqual(calls.commands[0].input, { hint: "[<request>]" });
	});
});

test("the section advertises the detected CLI", () => {
	const dir = fixture(cliDirectory);
	withPath(dir, () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		assert.ok(calls.sections[0].text().includes(dir), "the section names the detected directory");
		assert.match(calls.sections[0].text(), /openspec instructions --json/u);
	});
});

test("the section reminds the user when no CLI is on PATH", () => {
	withPath(fixture(emptyDirectory), () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		assert.match(calls.sections[0].text(), /not installed/u);
		assert.ok(calls.sections[0].text().includes(INSTALL_COMMAND));
	});
});

test("the section follows a PATH that gains the CLI", () => {
	const empty = fixture(emptyDirectory);
	withPath(empty, () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		assert.match(calls.sections[0].text(), /not installed/u);
		const dir = fixture(cliDirectory);
		try {
			process.env.PATH = dir;
			assert.ok(calls.sections[0].text().includes(dir), "the same section now reports the CLI");
		} finally {
			process.env.PATH = empty;
		}
	});
});

test("a missing CLI answers with the install reminder and injects nothing", () => {
	withPath(fixture(emptyDirectory), () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		const { sent, agent } = makeAgent();
			const result = calls.commands[0].handler({ agent, rawInput: "add a thing", signal: new AbortController().signal });
			assert.equal(result.kind, "error");
			assert.ok(result.text.includes(INSTALL_COMMAND));
			assert.doesNotMatch(result.text, /then restart|restart DSH/iu, "detection refreshes on the next call without a restart");
			assert.equal(sent.length, 0, "nothing reaches the model");
	});
});

test("an installed CLI hands the request to the model as a non-user notice", () => {
	const dir = fixture(cliDirectory);
	withPath(dir, () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		const { sent, agent } = makeAgent();
		const result = calls.commands[0].handler({ agent, rawInput: "add a login form", signal: new AbortController().signal });
		assert.deepEqual(result, { kind: "success", text: "Handed the request to the OpenSpec workflow." });
		assert.equal(sent.length, 1);
		const [message] = sent;
		assert.equal(message.role, "user");
		assert.deepEqual(message.source, { kind: "openspec", form: "notice", summary: "Use the OpenSpec workflow" });
		assert.match(message.content[0].text, /add a login form/u);
		assert.ok(message.content[0].text.includes(dir), "the prompt names the detected directory");
	});
});

test("a bare invocation asks for the state and the next step", () => {
	const dir = fixture(cliDirectory);
	withPath(dir, () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		const { sent, agent } = makeAgent();
		const result = calls.commands[0].handler({ agent, rawInput: "   ", signal: new AbortController().signal });
		assert.deepEqual(result, { kind: "success", text: "Checking the OpenSpec workflow." });
		assert.match(sent[0].content[0].text, /Continue the OpenSpec workflow/u);
	});
});

test("the command re-detects instead of trusting the load-time snapshot", () => {
	withPath(fixture(emptyDirectory), () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		assert.match(calls.sections[0].text(), /not installed/u);
		const dir = fixture(cliDirectory);
		withPath(dir, () => {
			const { sent, agent } = makeAgent();
			const result = calls.commands[0].handler({ agent, rawInput: "next", signal: new AbortController().signal });
			assert.equal(result.kind, "success");
			assert.equal(sent.length, 1);
		});
	});
});

test("the injection uses the agent's followup seam and nothing else", () => {
	const dir = fixture(cliDirectory);
	withPath(dir, () => {
		const { calls, ctx } = makeContext();
		apply(ctx);
		assert.throws(
			() => calls.commands[0].handler({ agent: {}, rawInput: "x", signal: new AbortController().signal }),
			(error) => {
				assert.equal(error.constructor, TypeError);
				assert.match(error.message, /followup/u);
				return true;
			},
		);
	});
});
