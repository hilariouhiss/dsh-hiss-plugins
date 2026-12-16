export type SkillScope = 'global' | 'project';
/** Every file of each skill this release installs, by skill and then by path inside the skill's folder. */
export declare function expectedSkillFiles(version: string, workflows?: readonly string[]): Map<string, Map<string, string>>;
/** Each skill's SKILL.md: what an install is compared with to tell whether it is current. */
export declare function expectedSkillContents(version: string, workflows?: readonly string[]): Map<string, string>;
/** Vercel writes Eve a copy with only the frontmatter its agent reads. */
export declare function projectSkillText(toolId: string, shared: string): string;
type Targets = {
    scope: SkillScope;
    cwd?: string;
    agents: readonly string[];
};
/** The hash GitHub reports for a skill folder holding these files (paths inside the folder). */
export declare function skillFolderHash(files: ReadonlyMap<string, string>): string;
export declare function readGlobalSkillLock(): Promise<{
    lockPath: string;
    lock: {
        version: number;
        skills: Record<string, Record<string, unknown>>;
        dismissed?: unknown;
    };
}>;
export declare function installReleaseSkills(targets: Targets, names: string[], version: string): Promise<Map<string, Error>>;
export declare function removeManagedSkills(targets: Targets, names: string[]): Promise<void>;
export {};
//# sourceMappingURL=skill-installer.d.ts.map