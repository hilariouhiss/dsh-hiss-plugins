/**
 * The team's choice to keep OpenSpec's skills in the repository, recorded as
 * `skillsScope: project` in `openspec/config.yaml`. It sits with the project's
 * other settings, so it is reviewed and committed like them, and a teammate
 * who pulls it is not asked again.
 */
/** Whether the project recorded that its skills stay in the repository. */
export declare function keepsProjectSkills(projectPath: string): boolean;
/**
 * Return the file to commit, or undefined if the choice was already saved.
 * Throw before writing when the config can't be edited safely.
 */
export declare function rememberProjectSkills(projectPath: string): Promise<string | undefined>;
/** A failed config edit should not undo a successful install or stop an update. */
export declare function rememberProjectSkillsAndReport(projectPath: string): Promise<void>;
/** A switch to global skills must clear the saved choice before removing the project copies. */
export declare function forgetProjectSkills(projectPath: string): Promise<void>;
//# sourceMappingURL=project-skills-scope.d.ts.map