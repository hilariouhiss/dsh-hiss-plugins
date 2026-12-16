/**
 * Edits settings in YAML files that people write, such as openspec/config.yaml.
 * The rest of the file keeps its exact text, comments included.
 */
import { PresetError } from './errors.js';
/** The text of a top-level setting, such as "schema: tdd\n". Null if it isn't set. */
export declare function settingText(filePath: string, source: string, key: string): string | null;
/**
 * Replaces, adds or removes top-level settings. New ones go at the top.
 *
 * @param changes - The new text for each setting, or null to remove it
 * @returns The file's new text
 * @throws PresetError if the file can't be edited safely
 */
export declare function changeSettings(filePath: string, source: string, changes: Record<string, string | null>): string;
/** Replaces a setting whose value is text, keeping any comment after it. */
export declare function replaceSetting(filePath: string, source: string, key: string, newKey: string, value: string): string;
/** For YAML that's valid but that OpenSpec doesn't know how to edit. */
export declare function cannotEdit(filePath: string): PresetError;
//# sourceMappingURL=edit-yaml.d.ts.map