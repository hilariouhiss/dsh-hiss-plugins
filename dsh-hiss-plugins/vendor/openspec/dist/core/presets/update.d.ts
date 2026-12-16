/** Moves linked presets to their repos' latest commits, for `openspec preset update`. */
export interface UpdatedPresets {
    repo: string;
    from: string;
    /** Same as `from` if the link was already up to date. */
    to: string;
    presets: string[];
    /**
     * What changed in the linked presets, or why that's not known. `changed`
     * has the presets that changed, or whose schema did.
     */
    changes: {
        diff: string;
        changed: string[];
    } | {
        unknown: string;
    };
}
/**
 * Updates one linked repo, or all of them if `repo` isn't given.
 *
 * @throws PresetError, and leaves config.yaml unchanged, if any can't be updated
 */
export declare function updatePresets(projectRoot: string, repo?: string, onDownload?: (repo: string) => void): Promise<UpdatedPresets[]>;
//# sourceMappingURL=update.d.ts.map