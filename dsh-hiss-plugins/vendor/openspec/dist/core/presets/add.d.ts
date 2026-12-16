/** Links presets from a repo or a local folder, for `openspec preset add`. */
import { YAMLSeq, type Document, type YAMLMap } from 'yaml';
export interface AddedPresets {
    added: string[];
    alreadyLinked: string[];
    /** The repo URL or path they're linked from. */
    from: string;
    sha?: string;
    /** Local links that were replaced by a link to the repo. */
    replaced: Array<{
        name: string;
        path: string;
    }>;
    /** Set if new changes now use a preset by default, rather than a schema. */
    newDefault?: {
        preset: string;
        insteadOf: string;
    };
}
/** @throws PresetError, and leaves config.yaml unchanged, if any preset can't be linked */
export declare function addPresets(projectRoot: string, presets: string[], repoOrPath: string, onDownload?: (repo: string) => void): Promise<AddedPresets>;
/** Edits the `presets` list in config.yaml, creating it if needed. */
export declare function editPresetLinks(projectRoot: string, edit: (list: YAMLSeq<YAMLMap>, doc: Document) => void): void;
/**
 * What config.yaml would be after an edit to its `presets` list.
 *
 * @param remove - Other settings to remove
 */
export declare function planConfigEdit(projectRoot: string, edit: (list: YAMLSeq<YAMLMap>, doc: Document) => void, remove?: string[]): {
    filePath: string;
    text: string;
};
export declare function writeFile(filePath: string, text: string): void;
/** A link's `use` list. */
export declare function useList(entry: YAMLMap, filePath: string): YAMLSeq;
/** Where a project's config is, or would be. */
export declare function configFilePath(projectRoot: string): string;
export declare function readConfig(filePath: string): string;
/** Whether two repo URLs are for the same repo. */
export declare function isSameRepo(a: string, b: string): boolean;
/** Whether two paths are the same folder. */
export declare function isSameFolder(a: string, b: string): boolean;
export declare function assertPresetName(name: string): void;
//# sourceMappingURL=add.d.ts.map