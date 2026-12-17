/**
 * The six Ponytail skills bundled with the plugin. Files under `skills/` are
 * verbatim copies of upstream v4.9.0; see `ponytail-NOTICE.md`.
 * @module dsh-hiss-plugins/ponytail/skills
 */
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSkillFile } from "../skill-file.js";

/** Every bundled Ponytail skill name, primary skill first. */
export const PONYTAIL_SKILL_NAMES = [
	"ponytail",
	"ponytail-review",
	"ponytail-audit",
	"ponytail-debt",
	"ponytail-gain",
	"ponytail-help",
];

/**
 * Load the bundled Ponytail skill definitions for runtime registration.
 * @returns {object[]} definitions accepted by `ctx.skills.register`.
 */
export function ponytailSkills() {
	return PONYTAIL_SKILL_NAMES.map((name) => {
		const path = fileURLToPath(new URL(`./skills/${name}/SKILL.md`, import.meta.url));
		const parsed = parseSkillFile(path);
		if (parsed.name !== name) throw new Error(`unexpected ponytail skill name ${parsed.name} in ${path}`);
		return {
			name,
			description: parsed.description,
			content: parsed.content,
			path,
			resourceBase: { kind: "directory", path: dirname(path) },
			source: "bundled-ponytail",
		};
	});
}
