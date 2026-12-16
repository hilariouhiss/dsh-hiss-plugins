/**
 * Strict reader for the `presets` list in openspec/config.yaml.
 *
 * `readProjectConfig` ignores fields it can't understand, with a warning.
 * Ignoring a bad entry here would drop a team's rules from every change, so
 * this reader stops with an error instead.
 */
/** Presets linked from a git repo, at one commit. */
export interface RepoPresetLink {
    repo: string;
    sha: string;
    use: string[];
}
/** Presets linked from a folder on this machine. */
export interface FolderPresetLink {
    /** As config.yaml has it, until `readPresetLinks` makes it absolute. */
    path: string;
    use: string[];
}
/** One entry in the `presets` list: one preset collection, and the presets used from it. */
export type PresetLink = RepoPresetLink | FolderPresetLink;
export declare function isRepoLink(link: PresetLink): link is RepoPresetLink;
/** How messages name a link's preset collection. */
export declare function presetCollectionName(link: PresetLink): string;
/** The presets a project links, in the order config.yaml lists them. */
export declare function readPresetLinks(projectRoot: string): PresetLink[];
/** Checks the value of `presets`, and makes each folder's path absolute. */
export declare function resolvePresetLinks(raw: unknown, filePath: string): PresetLink[];
/**
 * The `path` to write in config.yaml for a folder: relative to config.yaml's
 * folder if the user gave a relative path, and absolute otherwise.
 *
 * @param configPath - Where config.yaml is, or would be
 * @param given - The path as the user typed it
 */
export declare function folderLinkPath(configPath: string, given: string): string;
/** Checks the value of `presets`. `filePath` is only for messages. */
export declare function parsePresetLinks(raw: unknown, filePath: string): PresetLink[];
//# sourceMappingURL=links.d.ts.map