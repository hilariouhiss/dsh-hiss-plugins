/**
 * The carrier-owned `/workflow` command. It stays registered while the workflow
 * row is off, so it can report, toggle and plan migration of that row. Toggling
 * goes through the host plugin manager and therefore follows profile persistence
 * and HMR/restart semantics exactly like the Plugins page switch.
 * @module dsh-hiss-plugins/workflow/control
 */
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { buildMigrationPrompt } from "./migration.js";
import { openspecCommand } from "./openspec-cli.js";
import { migrateProjectSkillsForCwd } from "./project-skills.js";

/** The module specifier identifying the workflow row in pluginManager.listPlugins(). */
export const WORKFLOW_MODULE = "dsh-hiss-plugins/workflow";

/** Printed for any input outside the small command grammar. */
export const USAGE = "Usage: /workflow [on|off|status|migrate [--apply]]";

function messageOf(error) {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Register `/workflow` from the carrier row (never from the workflow row itself).
 * @param {import("@deepseek-ai/cordis").Context} ctx
 */
export function registerWorkflowControl(ctx) {
	if (typeof ctx.inject !== "function") return;
	ctx.inject(["commands", "pluginManager", "workingDirectory"], (controlCtx) => {
		controlCtx.commands.register({
			name: "workflow",
			description: "Show, enable, disable or migrate the unified workflow",
			input: { hint: "on | off | status | migrate [--apply]" },
			handler: (invocation) => runControl(controlCtx, invocation),
		});
	});
}

/** Find the row even while it is switched off. */
async function workflowRow(manager) {
	const rows = await manager.listPlugins();
	return rows.find((row) => row.moduleName === WORKFLOW_MODULE);
}

/** @returns {Promise<{ kind: "success" | "error", text: string }>} */
async function runControl(controlCtx, invocation) {
	const parts = invocation.rawInput.trim().toLowerCase().split(/\s+/u).filter(Boolean);
	const action = parts.length === 0 ? "status" : parts[0];
	const simple = parts.length <= 1 && ["on", "off", "status"].includes(action);
	const migrate = action === "migrate" && (parts.length === 1 || parts.length === 2 && parts[1] === "--apply");
	if (!simple && !migrate) {
		return { kind: "error", text: USAGE };
	}
	if (action === "migrate") return runMigrate(controlCtx, invocation, parts.length === 2);
	try {
		const row = await workflowRow(controlCtx.pluginManager);
		if (row === undefined) return { kind: "error", text: "Workflow row was not found in this profile." };
		if (action === "status") return { kind: "success", text: row.enabled === true ? "Workflow is on." : "Workflow is off." };
		const enabled = action === "on";
		const label = enabled ? "on" : "off";
		let migrationNote = "";
		if (enabled) {
			try {
				// Project-level skills outrank runtime skills, so clean them before turning
				// the row on. HMR enables it immediately; without HMR the save still persists.
				const cwd = await controlCtx.workingDirectory.ensure(invocation.agent, invocation.signal);
				const cleanup = migrateProjectSkillsForCwd(cwd);
				if (cleanup.moved.length > 0) migrationNote += ` Moved ${cleanup.moved.length} legacy project skill${cleanup.moved.length === 1 ? "" : "s"} to ${cleanup.backupDir}.`;
				for (const failure of cleanup.errors) migrationNote += ` Could not move ${failure.name}: ${failure.message}.`;
			} catch (error) {
				if (invocation.signal.aborted) throw error;
				migrationNote += ` Legacy project skill migration failed: ${messageOf(error)}.`;
			}
		}
		if (row.enabled === enabled) return { kind: "success", text: `Workflow is already ${label}.${migrationNote}` };
		if (row.readOnlyReason !== undefined) return { kind: "error", text: `Workflow cannot be toggled: ${row.readOnlyReason}.` };
		const result = await controlCtx.pluginManager.setPluginEnabled(row.entryId, enabled);
		if (result.application === "applied") return { kind: "success", text: `Workflow ${enabled ? "enabled" : "disabled"}.${migrationNote}` };
		if (result.application === "restart-required") return { kind: "success", text: `Workflow ${enabled ? "enabled" : "disabled"}. Restart DSH to apply the change.${migrationNote}` };
		const detail = result.error?.message ?? result.error?.diagnostic ?? result.error?.code ?? "no details";
		return { kind: "error", text: `Could not switch workflow ${label}: ${result.application} (${detail}).` };
	} catch (error) {
		return { kind: "error", text: `Could not access the workflow switch: ${messageOf(error)}` };
	}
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
