/**
 * The always-on `/workflow` command. It reports the unified workflow status and
 * hands the `/workflow migrate [--apply]` protocol to the model. There is no
 * switch: the workflow is mounted by the single plugin row and cannot be turned off.
 * @module dsh-hiss-work/workflow/control
 */
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { buildMigrationPrompt } from "./migration.js";
import { openspecCommand } from "./openspec-cli.js";

/** Printed for any input outside the small command grammar. */
export const USAGE = "Usage: /workflow [status|migrate [--apply]] — the workflow is always on and cannot be switched off.";

/** The always-on state reported by `/workflow` and `/workflow status`. */
const ACTIVE_TEXT = "The unified workflow is active. It is always on.";

function messageOf(error) {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Register `/workflow` when the profile has a command registry and a working
 * directory service (the migration protocol resolves the session workspace).
 * @param {import("@deepseek-ai/cordis").Context} ctx
 */
export function registerWorkflowControl(ctx) {
	if (typeof ctx.inject !== "function") return;
	ctx.inject(["commands", "workingDirectory"], (controlCtx) => {
		controlCtx.commands.register({
			name: "workflow",
			description: "Report the unified workflow status or migrate existing workflow files",
			input: { hint: "status | migrate [--apply]" },
			handler: (invocation) => runControl(controlCtx, invocation),
		});
	});
}

/** @returns {Promise<{ kind: "success" | "error", text: string }>} */
async function runControl(controlCtx, invocation) {
	const parts = invocation.rawInput.trim().toLowerCase().split(/\s+/u).filter(Boolean);
	const action = parts.length === 0 ? "status" : parts[0];
	const status = parts.length <= 1 && action === "status";
	const migrate = action === "migrate" && (parts.length === 1 || parts.length === 2 && parts[1] === "--apply");
	if (status) return { kind: "success", text: ACTIVE_TEXT };
	if (!migrate) return { kind: "error", text: USAGE };
	return runMigrate(controlCtx, invocation, parts.length === 2);
}

/** Hand the migration protocol to the model; only the preview runs without --apply. */
async function runMigrate(controlCtx, invocation, apply) {
	let cwd;
	try {
		cwd = await controlCtx.workingDirectory.ensure(invocation.agent, invocation.signal);
	} catch (error) {
		if (invocation.signal.aborted) throw error;
		return { kind: "error", text: `Cannot read the session working directory: ${messageOf(error)}` };
	}
	const text = buildMigrationPrompt({ cwd, apply, cliCommand: openspecCommand() });
	invocation.agent.followup(createUserMessage({
		content: [{ type: "text", text }],
		source: {
			kind: "workflow-migrate",
			form: "notice",
			summary: apply ? "Migrate existing workflow files with a backup" : "Plan migration of existing workflow files",
		},
	}));
	return {
		kind: "success",
		text: apply
			? "Migrating existing workflow files with a backup. I will report what changed and what needs attention."
			: "Inspecting existing workflow files. I will report a migration plan before changing anything.",
	};
}
