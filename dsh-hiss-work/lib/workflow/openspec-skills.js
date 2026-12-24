/**
 * The OpenSpec skills registered by the plugin. Files under `lib/skills/` are
 * first-party derivatives of the upstream 2.4.1 templates; their verbatim
 * baselines live under `upstream/openspec/` and are never registered. Runtime
 * reads the static derived files and never imports CLI code.
 * @module dsh-hiss-work/workflow/openspec-skills
 */
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSkillFile } from "../skill-file.js";

/** Every bundled OpenSpec skill name, router first. */
export const OPENSPEC_SKILL_NAMES = [
	"openspec",
	"openspec-explore",
	"openspec-propose",
	"openspec-new-change",
	"openspec-continue-change",
	"openspec-ff-change",
	"openspec-update-change",
	"openspec-apply-change",
	"openspec-verify-change",
	"openspec-sync-specs",
	"openspec-archive-change",
	"openspec-bulk-archive-change",
	"openspec-onboard",
];

/**
 * Load the bundled OpenSpec skills for runtime registration, prefixing each
 * body so its `openspec ...` examples use the package's pinned CLI command.
 * @param {string} cliCommand bundled CLI command line.
 * @returns {object[]} definitions accepted by `ctx.skills.register`.
 */
export function bundledOpenspecSkills(cliCommand) {
	return OPENSPEC_SKILL_NAMES.map((name) => {
		const path = fileURLToPath(new URL(`../skills/${name}/SKILL.md`, import.meta.url));
		const parsed = parseSkillFile(path);
		if (parsed.name !== name) throw new Error(`unexpected OpenSpec skill name ${parsed.name} in ${path}`);
		const content = [
			"> Plugin runtime note: this bundled OpenSpec skill is provided by dsh-hiss-work.",
			`> The bundled OpenSpec CLI command prefix is: \`${cliCommand}\``,
			"> Every `openspec ...` example below is shorthand for that bundled command: replace the leading `openspec` with the command prefix above. Do not look up `openspec` on PATH or install/upgrade a global CLI.",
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
