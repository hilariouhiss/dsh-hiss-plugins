/**
 * Model-facing protocol for `/workflow migrate`. The host only resolves the
 * project directory and hands this instruction to the model; inspection and
 * migration stay with the agent's normal file tools and the bundled CLI.
 * @module dsh-hiss-work/workflow/migration
 */

/**
 * @param {{ cwd: string, apply: boolean, cliCommand: string }} input
 * @returns {string} the complete migration instruction.
 */
export function buildMigrationPrompt({ cwd, apply, cliCommand }) {
	const rules = [
		"Existing OpenSpec change and main-spec artifacts remain authoritative. Never overwrite or delete an existing OpenSpec change, spec, config or archive.",
		"Preserve original bytes. Everything removed from an active legacy location must first be copied into `.dsh-hiss-work/migration-backup/<UTC-timestamp>/` inside the project, with its relative path intact. Do not delete the backup.",
		"Do not invent requirements. If a Superpowers document is incomplete or ambiguous, record the open question instead of guessing.",
		"Never install or upgrade a global CLI. Use the bundled CLI mentioned below. Do not initialize OpenSpec without permission, and do not auto-archive or discard existing changes.",
		"Do not commit or change git history. Do not touch unrelated project files, unrelated skills or unrelated packages.",
	];
	const preview = [
		"Plan a non-destructive migration of existing Superpowers and OpenSpec files in this project.",
		"",
		"Project directory: " + cwd,
		"Bundled hiss-cli (first-party OpenSpec CLI): " + cliCommand,
		"",
		"This turn is planning and inspection only. Do not modify, edit, write, move or delete files, run formatters, or change git state. Read-only CLI status/context commands are allowed.",
		"",
		"Inventory and report:",
		"- `.hiss/`: root/config (`.hiss/config.yaml`), active changes with `.hiss.yaml` metadata and main specs (authoritative existing work).",
		"- `docs/superpowers/specs` and `docs/superpowers/plans`: classify active versus historical material and pair related spec/plan files.",
		"- `.superpowers/`: scratch plans, ledgers or worktrees, if present; identify whether anything still has unique information.",
		"- project-level `.agents/skills` and `.dsh/skills`: list `brainstorming`, `writing-plans`, `using-superpowers`, `executing-plans`, `subagent-driven-development` and generated `hiss-*` skills that outrank the plugin runtime.",
		"- `AGENTS.md` references to the old planning paths or skills.",
		"",
		"Propose a table of source → disposition (keep as authoritative OpenSpec, synthesize a new OpenSpec change, archive only, or leave untouched) → target path → conflicts or missing information. A Superpowers spec/plan pair that is still active but has no OpenSpec counterpart should become one OpenSpec change under `.hiss/changes/<name>/` with proposal, specs, design when needed, and tasks. Content already covered by OpenSpec must not become another change. Keep separate features separate.",
		"The migration may move consumed legacy files into the backup and move only conflicting project-level planning/generated skills out of the active scan paths. Existing unrelated skills and OpenSpec files stay in place.",
		"",
		"End with the proposed changes, unanswered questions and verification steps. Do not apply anything yet: wait for my explicit confirmation. I can confirm in the next message or explicitly run `/workflow migrate --apply`.",
	];
	if (!apply) return preview.join("\n");
	return [
		"The user has explicitly requested migration application by running `/workflow migrate --apply`.",
		"",
		"Project directory: " + cwd,
		"Bundled hiss-cli (first-party OpenSpec CLI): " + cliCommand,
		"",
		"First take a fresh inventory, then apply a conservative migration. If a conflict cannot be resolved without choosing product behavior, stop and report it instead of overwriting or guessing.",
		"",
		"## Procedure",
		"1. Create `.dsh-hiss-work/migration-backup/<UTC-timestamp>/` and copy every file before moving or replacing it. Keep relative paths. The backup is the safety net, not a second active plan.",
		"2. Use the bundled CLI instructions to author OpenSpec artifacts for active Superpowers spec/plan pairs that have no OpenSpec counterpart. One coherent change per feature or bug. Write only through the OpenSpec workflow: proposal, spec deltas, design when useful, and tasks. Do not create `docs/superpowers/specs` or `docs/superpowers/plans` files.",
		"3. Never overwrite or merge ambiguously into an existing OpenSpec change. If its scope overlaps, report the overlap and leave both original documents intact. Do not delete or rewrite existing OpenSpec main specs unless the OpenSpec workflow explicitly calls for it and the change is verified.",
		"4. After each replacement is verified on disk, move the consumed legacy source files into the backup and remove only those exact legacy paths. Do not delete the backup. Historical files with no unconverted active content may remain where they are; report them rather than destroying them.",
		"5. Move only project-level conflicting skill directories (`brainstorming`, `writing-plans`, `using-superpowers`, `executing-plans`, `subagent-driven-development`, and generated `hiss-*`) from `.agents/skills` or `.dsh/skills` into the backup, preserving names. Leave unrelated skills untouched. The plugin-owned runtime skills and bundled CLI replace them after migration.",
		"6. Keep the `.hiss/` root in place. Do not initialize another root. Update only inaccurate references in `AGENTS.md`; preserve maintainer rules and all unrelated content.",
		"7. Verify with read-only listing and bundled CLI status/validate where available. Report migrated changes, moved sources, backup location, anything left untouched and unresolved gaps. Do not commit.",
		"",
		"## Boundaries",
		...rules,
	].join("\n");
}
