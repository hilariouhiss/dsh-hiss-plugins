import { type SkillScope } from './skill-installer.js';
import { type GlobalSkillChange } from './global-skill-changes.js';
export type { SkillScope };
export declare const SKILL_SCOPES: readonly SkillScope[];
export declare function supportsGlobalSkills(toolId: string): boolean;
export declare function isHomeFolder(projectPath: string): boolean;
/**
 * Whether the project holds OpenSpec skills or commands of its own. The home
 * folder never does: what sits in its `.agents/skills` is the global install.
 */
export declare function projectHasOwnSkills(projectPath: string): boolean;
export declare function readGlobalSkills(): Promise<{
    skills: string[];
    agents: string[];
}>;
type GlobalInstallInput = {
    toolIds?: readonly string[];
    workflows: readonly string[];
    version: string;
    dryRun?: boolean;
    overwriteEdits?: boolean;
    rewriteCurrent?: boolean;
    interactive?: boolean;
    movesProject?: boolean;
};
export declare function installGlobalSkills(input: GlobalInstallInput): Promise<{
    skills: string[];
    removedSkills: string[];
    unchanged: boolean;
    changes: GlobalSkillChange[];
}>;
/** A problem from the `skills` package, with the fix it suggests when it has one. */
export declare function describeSkillsError(error: unknown): string;
/** What to tell the user about skills a global refresh removes because the profile leaves them out. */
export declare function describeRemovedSkills(names: readonly string[], done?: boolean): string | undefined;
//# sourceMappingURL=global-skills.d.ts.map