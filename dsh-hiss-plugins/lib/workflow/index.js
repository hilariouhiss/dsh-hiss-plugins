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
