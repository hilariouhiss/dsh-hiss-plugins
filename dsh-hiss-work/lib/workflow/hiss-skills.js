/**
 * The hiss skills registered by the plugin for the OpenSpec method. Files
 * under `lib/skills/` are first-party derivatives of the upstream 2.4.1
 * templates, registered as `hiss` and `hiss-*`; their verbatim baselines live
 * under `upstream/openspec/` with upstream names and are never registered.
 * Runtime reads the static derived files and never imports CLI code.
 * @module dsh-hiss-work/workflow/hiss-skills
 */
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSkillFile } from "../skill-file.js";

/** Every bundled hiss skill name, router first. */
export const HISS_SKILL_NAMES = [
	"hiss",
	"hiss-explore",
	"hiss-propose",
	"hiss-new-change",
	"hiss-continue-change",
	"hiss-ff-change",
	"hiss-update-change",
	"hiss-apply-change",
	"hiss-verify-change",
	"hiss-sync-specs",
	"hiss-archive-change",
	"hiss-bulk-archive-change",
	"hiss-onboard",
];

/**
 * Load the bundled hiss skills for runtime registration, prefixing each
 * body so its `hiss-cli ...` examples use the package's pinned CLI command.
 * @param {string} cliCommand bundled CLI command line.
 * @returns {object[]} definitions accepted by `ctx.skills.register`.
 */
export function bundledHissSkills(cliCommand) {
	return HISS_SKILL_NAMES.map((name) => {
		const path = fileURLToPath(new URL(`../skills/${name}/SKILL.md`, import.meta.url));
		const parsed = parseSkillFile(path);
		if (parsed.name !== name) throw new Error(`unexpected hiss skill name ${parsed.name} in ${path}`);
		const content = [
			"> Plugin runtime note: this bundled skill is provided by dsh-hiss-work.",
			`> The bundled hiss-cli command prefix is: \`${cliCommand}\``,
			"> Every `hiss-cli ...` example below is shorthand for that bundled command: replace the leading `hiss-cli` with the command prefix above. Do not look up `hiss-cli` on PATH or install/upgrade a global CLI.",
			"> The unified `hiss-workflow` policy still owns task triage, planning ownership, and confirmation gates.",
			"",
			parsed.content,
		].join("\n");
		return {
			name,
			description: parsed.description,
			content,
			path,
			resourceBase: { kind: "directory", path: dirname(path) },
			source: "bundled-openspec",
		};
	});
}
