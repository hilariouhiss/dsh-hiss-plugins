/** Moves a project's setup into a new preset, for `openspec preset extract`. */
import type { ResolvedOpenSpecRoot } from '../root-selection.js';
/** One write, and how to put back what was there before it. */
export interface ExtractStep {
    run: () => void;
    /** Safe to call even if `run` stopped partway. */
    undo: () => void;
    /** What `run` creates and `undo` deletes. Kept if an earlier undo fails. */
    creates?: string;
}
export interface ExtractPlan {
    /**
     * What to do, in order. Nothing is deleted until it's in its new place, so
     * no file is lost if OpenSpec is stopped partway. Run them with `runExtract`.
     */
    steps: ExtractStep[];
    folder: string;
    presetPath: string;
    /** Changes in progress that get the new preset. */
    updatedChanges: string[];
    movedSettings: string[];
    /** Changes in progress that lose the moved settings. */
    changesLosingSettings: string[];
}
/** Checks everything first, so that the steps only fail if a file can't be written. */
export declare function planExtract(root: ResolvedOpenSpecRoot, name: string, folderArgument: string): Promise<ExtractPlan>;
/**
 * Runs a plan's steps. If one fails, puts back everything the earlier ones
 * changed, so that the project isn't left half moved.
 *
 * @throws PresetError if a step fails
 */
export declare function runExtract(plan: ExtractPlan): void;
//# sourceMappingURL=extract.d.ts.map