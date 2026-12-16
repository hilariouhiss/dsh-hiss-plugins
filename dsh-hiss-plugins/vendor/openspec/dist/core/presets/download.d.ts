/**
 * Downloaded preset collections. Each commit is a folder in OpenSpec's global
 * data directory. The folder only exists once its download is complete, so
 * commands can use it as soon as they see it.
 */
import { downloadCommit } from './git.js';
/** Where a commit of a preset collection is, once it's downloaded. */
export declare function presetCollectionDir(repo: string, sha: string): string;
/**
 * Gets a commit of a preset collection, and returns its folder. Goes online
 * only if it isn't on this machine yet.
 *
 * @throws PresetError
 */
export declare function getPresetCollection(repo: string, sha: string, options?: {
    onDownload?: () => void;
    download?: typeof downloadCommit;
}): Promise<string>;
/**
 * Looks up the latest commit on a preset collection's default branch.
 *
 * @throws PresetError
 */
export declare function getLatestCommit(repo: string): Promise<string>;
/**
 * Renames a finished download into place. If another command got there first,
 * its copy is used: both are of the same commit.
 */
export declare function moveIntoPlace(temp: string, dir: string, rename?: (from: string, to: string) => Promise<void>): Promise<void>;
//# sourceMappingURL=download.d.ts.map