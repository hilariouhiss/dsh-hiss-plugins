/**
 * Reads presets and the schemas they use from a preset collection: a folder
 * with presets in `presets/` and, optionally, schemas in `schemas/`.
 */
import { type Settings } from '../project-config.js';
/** A preset collection on this machine. */
export interface PresetCollection {
    /** Its repo URL or path, for messages. */
    name: string;
    dir: string;
    /** Whether `dir` is a downloaded copy of a repo, rather than a local folder. */
    downloaded: boolean;
}
export interface Preset {
    name: string;
    filePath: string;
    collection: PresetCollection;
    schema: {
        name: string;
        dir: string;
    };
    settings: Settings;
}
/**
 * How messages name a file in a preset collection. For a repo, it's the file's
 * path in the repo: editing the downloaded copy would change the preset on
 * this machine only.
 *
 * @param repo - What to call the repo
 */
export declare function shownPath(file: string, collection: PresetCollection, repo?: string): string;
/** Finishes the fix for a problem in a preset collection, which might need a new commit. */
export declare function withUpdateStep(fix: string, collection: PresetCollection): string;
/**
 * Reads one preset, and finds the schema it uses.
 *
 * @throws PresetError if the preset is missing or invalid
 */
export declare function readPreset(name: string, collection: PresetCollection): Preset;
/**
 * Parses a preset's settings. Stops at a value that config.yaml would leave
 * out with a warning, because that would drop a team's rules from its changes.
 *
 * @param invalid - Called with the first problem
 */
export declare function parsePresetSettings(fields: Record<string, unknown>, invalid: (problem: string) => never): Settings;
//# sourceMappingURL=preset.d.ts.map