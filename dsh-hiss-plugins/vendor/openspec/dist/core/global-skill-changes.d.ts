import type { UpdatePlanAction } from './update-plan.js';
export type GlobalSkillChange = {
    path: string;
    action: UpdatePlanAction;
    edit: 'clean' | 'edited' | 'unknown';
};
/** Inspect one skill in every destination the installer will replace together. */
export declare function globalSkillChanges(input: {
    name: string;
    shared: string;
    directories: ReadonlySet<string>;
    released: ReadonlyMap<string, string>;
    installedHash: unknown;
    remove: boolean;
    force?: boolean;
}): GlobalSkillChange[];
//# sourceMappingURL=global-skill-changes.d.ts.map