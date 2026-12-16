/**
 * The single workflow row. It owns the unified skill pack, triage policy, the
 * `/openspec` command and the optional link used by `/feat` and `/fix` in extend.
 * @module dsh-hiss-plugins/workflow
 */
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { registerWorkflowLink } from "./link.js";
import { openspecCommand } from "./openspec-cli.js";
import { adoptionText, commandPrompt, workflowPrompt } from "./policy.js";
import { workflowSkills } from "./skills.js";
import { migrateProjectSkillsForCwd } from "./project-skills.js";

export const name = "workflow";
export const inject = ["commands", "skills", "systemPrompt"];

/**
 * Register the one integrated workflow.
 * @param {import("@deepseek-ai/cordis").Context} ctx
 */
export function apply(ctx) {
	const cliCommand = openspecCommand();
	ctx.systemPrompt.section({
		name: "workflow:adoption",
		order: 5,
		text: adoptionText(cliCommand),
	});
	for (const skill of workflowSkills(cliCommand)) {
		ctx.skills.register(skill);
	}
	ctx.commands.register({
		name: "openspec",
		description: "Use the bundled OpenSpec CLI for a full change workflow",
		input: { hint: "[<request>]" },
		handler: (invocation) => runOpenspec(invocation, cliCommand),
	});
	const unregister = registerWorkflowLink({
		commandPrompt: (kind, input) => commandPrompt(kind, input, cliCommand),
	});
	ctx.effect(() => unregister, "dsh-hiss-plugins.workflow-link");
	// Project skills outrank plugin runtime skills. Move known legacy project entries
	// out of the two scanned roots whenever this row becomes active.
	if (typeof ctx.on === "function") {
		ctx.on("agent/created", ({ agent }) => migrateForAgent(ctx, agent));
	}
	if (typeof ctx.inject === "function") {
		ctx.inject(["agents"], (agentCtx) => {
			try {
				for (const agent of agentCtx.agents.list?.() ?? []) migrateForAgent(ctx, agent);
			} catch (error) {
				ctx.logger?.warn?.(`dsh-hiss-plugins: could not scan active sessions for legacy project skills: ${error instanceof Error ? error.message : String(error)}`);
			}
		});
	}
}

/** Move managed project skills for one agent's project; failures never break activation. */
function migrateForAgent(ctx, agent) {
	const cwd = agent?.session?.header?.cwd;
	if (typeof cwd !== "string" || cwd.length === 0) return;
	try {
		const result = migrateProjectSkillsForCwd(cwd);
		if (result.moved.length > 0) ctx.logger?.info?.(`dsh-hiss-plugins: moved ${result.moved.length} legacy project skill(s) to ${result.backupDir}`);
		for (const failure of result.errors) ctx.logger?.warn?.(`dsh-hiss-plugins: could not move legacy project skill ${failure.name}: ${failure.message}`);
	} catch (error) {
		ctx.logger?.warn?.(`dsh-hiss-plugins: legacy project skill migration failed: ${error instanceof Error ? error.message : String(error)}`);
	}
}

/**
 * Hand one explicit OpenSpec request to the model. The CLI is executed by the
 * model through its sandboxed shell, never by the plugin handler.
 * @param {object} invocation
 * @param {string} cliCommand
 * @returns {{ kind: "success", text: string }}
 */
function runOpenspec(invocation, cliCommand) {
	const request = invocation.rawInput.trim();
	invocation.agent.followup(createUserMessage({
		content: [{ type: "text", text: workflowPrompt({ request, cliCommand }) }],
		source: { kind: "openspec", form: "notice", summary: "Use the OpenSpec workflow" },
	}));
	return {
		kind: "success",
		text: request.length === 0 ? "Checking the OpenSpec workflow." : "Handed the request to the OpenSpec workflow.",
	};
}
