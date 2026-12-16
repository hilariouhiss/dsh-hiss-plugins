/** The presets a project links. */
import { type PresetLink } from './links.js';
import { type Preset, type PresetCollection } from './preset.js';
/**
 * Gets a project's linked presets ready, and stops if one can't be used.
 * Commands call this once, before they start, and it's the only time they go
 * online. After that, reading a linked preset is synchronous and offline.
 *
 * @param onDownload - Called before each download
 */
export declare function prepareLinkedPresets(projectRoot: string, onDownload?: (repo: string) => void): Promise<void>;
/** The names of the presets a project links. The first is the default for new changes. */
export declare function linkedPresetNames(projectRoot: string): string[];
/**
 * Loads a preset that a project links.
 *
 * @param changeName - The change that uses the preset, for messages
 * @throws PresetError if the preset isn't linked or can't be used
 */
export declare function loadLinkedPreset(name: string, projectRoot: string, changeName?: string): Preset;
/** Loads every preset that a project links, in order. */
export declare function loadLinkedPresets(projectRoot: string): Preset[];
/**
 * Stops if a repo that only points to a store links presets itself. The
 * store's config.yaml decides which presets are linked, so these would be
 * ignored.
 */
export declare function assertPointerLinksNoPresets(pointerRoot: string, storeId: string): void;
/** Finds a link's preset collection on this machine. */
export declare function findPresetCollection(link: PresetLink): PresetCollection;
/** Whether there's a folder there that this user can see. */
export declare function isDirectory(dir: string): boolean;
//# sourceMappingURL=project.d.ts.map