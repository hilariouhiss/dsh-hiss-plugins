/**
 * Plugin-owned unified skill pack. Engineering disciplines are first-party
 * derived skills under `lib/skills/`; their verbatim upstream baselines live
 * under `upstream/superpowers/` for sync and provenance. The planning-chain
 * names are replaced so no second artifact workflow is opened.
 * @module dsh-hiss-work/workflow/skills
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { workflowSkillText } from "./policy.js";
import { bundledOpenspecSkills } from "./openspec-skills.js";

/** Engineering skills derived from the Superpowers baseline. */
export const UPSTREAM_SKILLS = [
	"test-driven-development",
	"systematic-debugging",
	"verification-before-completion",
	"requesting-code-review",
	"receiving-code-review",
	"using-git-worktrees",
	"finishing-a-development-branch",
	"diagnosing-superpowers",
	"dispatching-parallel-agents",
	"writing-skills",
];

const WRAPPERS = [
	{
		name: "using-superpowers",
		description: "Load the unified workflow policy before choosing skills; use only methods the task actually needs",
		content: [
			"# Using skills in the unified workflow",
			"",
			"Check applicability before acting, but do not turn a simple edit into a full process. Read the always-on triage policy, load `hiss-workflow` only when the task needs a durable planning path or phase guidance, and load engineering methods only when useful.",
			"When OpenSpec applies, it owns every specification, design, task and status artifact. Superpowers skills here provide engineering methods only; ignore any upstream advice that creates docs/superpowers specs, plans, execution ledgers, or forces brainstorming before a trivial change.",
		].join("\n"),
	},
	{
		name: "brainstorming",
		description: "Route idea refinement through the unified workflow without creating a second spec",
		content: [
			"# Planning entry (unified replacement)",
			"",
			"First triage the task. For Direct work, do not create a design document or run a brainstorming ritual. For Focused work, clarify only the decisions that affect the change and state the approach in conversation.",
			"For a Full change, OpenSpec is the sole owner: use its explore/propose workflow and write only its artifacts. Do not write docs/superpowers/specs or any second specification. Do not run openspec init unless the active dsh-hiss-work initialization guidance or the user explicitly authorizes it. Never install or upgrade a global CLI.",
		].join("\n"),
	},
	{
		name: "writing-plans",
		description: "Route plans into OpenSpec tasks instead of a second plan file",
		content: [
			"# Planning entry (unified replacement)",
			"",
			"For Direct or Focused work, keep the approach in the conversation and do not create a plan file. For a Full change, the OpenSpec change artifacts own the plan, design and tasks; obtain them with the bundled CLI instructions rather than writing docs/superpowers/plans.",
			"Use the smallest sufficient steps and existing checks. Do not introduce speculative abstraction or duplicate task lists.",
		].join("\n"),
	},
	{
		name: "executing-plans",
		description: "Execute OpenSpec tasks or a small agreed change without a second plan or ledger",
		content: [
			"# Execution (unified replacement)",
			"",
			"Execute the agreed scope for Direct or Focused work. For a Full change, read the current OpenSpec design, specs and tasks for the change and follow the OpenSpec apply workflow. Do not require a Superpowers plan file and do not create docs/superpowers plans or execution ledgers.",
			"Use test-driven-development and systematic-debugging as applicable, verify with the project's real checks, keep changes minimal and record task progress only in OpenSpec when it is the active workflow.",
		].join("\n"),
	},
	{
		name: "subagent-driven-development",
		description: "Coordinate bounded execution against OpenSpec tasks without a parallel plan workspace",
		content: [
			"# Coordinated execution (unified replacement)",
			"",
			"If delegating, give each worker one bounded task from the active OpenSpec change or agreed small change, the relevant files and verification command. Do not create a parallel plan, task list or ledger; OpenSpec owns tasks and status for a Full change, and conversation scope owns lighter changes.",
			"Review each result for behavior and quality, then run the real project checks before claiming progress.",
		].join("\n"),
	},
];

/** Read one derived engineering skill, stripping its frontmatter. */
function derivedEngineeringSkill(name) {
	const path = fileURLToPath(new URL(`../skills/${name}/SKILL.md`, import.meta.url));
	const raw = readFileSync(path, "utf8");
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/u.exec(raw);
	if (!match) throw new Error(`invalid derived skill: ${name}`);
	const description = /^description:\s*(.+)$/mu.exec(match[1])?.[1]?.trim();
	if (!description) throw new Error(`missing derived description: ${name}`);
	return { name, description, content: match[2].trim(), path, resourceBase: { kind: "directory", path: dirname(path) }, source: "upstream-superpowers" };
}

/**
 * Build the complete skill pack for the pinned CLI command.
 * @param {string} cliCommand bundled CLI command line.
 * @returns {object[]} definitions accepted by ctx.skills.register.
 */
export function workflowSkills(cliCommand) {
	return [
		{ name: "hiss-workflow", description: "Triage task complexity, choose Direct, Focused or Full change, and run the unified OpenSpec plus engineering workflow", content: workflowSkillText(cliCommand), source: "plugin" },
		...WRAPPERS.map((skill) => ({ ...skill, source: "plugin" })),
		...UPSTREAM_SKILLS.map(derivedEngineeringSkill),
		...bundledOpenspecSkills(cliCommand),
	];
}
