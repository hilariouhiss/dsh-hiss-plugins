/** Checks that a project can use a preset before linking it. */
import { type Preset, type PresetCollection } from './preset.js';
/**
 * Reads a preset, along with its lifecycle actions, which must not have the
 * same names as the project's.
 *
 * @throws PresetError if the preset can't be used
 */
export declare function checkPreset(name: string, collection: PresetCollection, projectRoot: string): Preset;
//# sourceMappingURL=check.d.ts.map