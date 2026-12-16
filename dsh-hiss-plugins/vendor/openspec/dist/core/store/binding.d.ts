export interface StoreCheckoutBinding {
    store: string;
    /** Canonical absolute path of the bound store checkout. */
    path: string;
    /** Canonical absolute path of the project directory the binding was made for. */
    project: string;
}
export type StoreCheckoutBindingRead = {
    kind: 'none';
    filePath: string;
} | {
    kind: 'unreadable';
    filePath: string;
    problem: string;
} | {
    kind: 'ok';
    filePath: string;
    binding: StoreCheckoutBinding;
};
export declare function getLocalStateDir(projectRoot: string): string;
export declare function getStoreCheckoutBindingPath(projectRoot: string): string;
export declare function readStoreCheckoutBindingSync(projectRoot: string): StoreCheckoutBindingRead;
export declare function writeStoreCheckoutBinding(projectRoot: string, binding: StoreCheckoutBinding): Promise<string>;
export declare function removeStoreCheckoutBinding(projectRoot: string): Promise<boolean>;
/**
 * A `.git` entry strictly below the project root, on the way up from where the
 * command ran. It means the command ran in a separate Git checkout (a nested
 * worktree, clone, or submodule) that has no `openspec/` of its own, so the
 * config and binding found above belong to a different checkout. Both paths
 * must be canonical.
 */
export declare function findNestedGitCheckoutSync(startDir: string, projectRoot: string): string | null;
//# sourceMappingURL=binding.d.ts.map