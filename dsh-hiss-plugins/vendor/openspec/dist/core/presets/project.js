/** The presets a project links. */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { isMap, parseDocument } from 'yaml';
import { isKebabId } from '../id.js';
import { resolveConfigFilePath } from '../project-config.js';
import { sanitizeInline } from '../references.js';
import { getPresetCollection, presetCollectionDir } from './download.js';
import { PresetError } from './errors.js';
import { isRepoLink, readPresetLinks } from './links.js';
import { readPreset } from './preset.js';
/**
 * Gets a project's linked presets ready, and stops if one can't be used.
 * Commands call this once, before they start, and it's the only time they go
 * online. After that, reading a linked preset is synchronous and offline.
 *
 * @param onDownload - Called before each download
 */
export async function prepareLinkedPresets(projectRoot, onDownload) {
    for (const link of readPresetLinks(projectRoot)) {
        if (isRepoLink(link)) {
            await getPresetCollection(link.repo, link.sha, {
                onDownload: () => onDownload?.(link.repo),
            });
        }
        const collection = findPresetCollection(link);
        for (const name of link.use) {
            readPreset(name, collection);
        }
    }
}
/** The names of the presets a project links. The first is the default for new changes. */
export function linkedPresetNames(projectRoot) {
    return readPresetLinks(projectRoot).flatMap((link) => link.use);
}
/**
 * Loads a preset that a project links.
 *
 * @param changeName - The change that uses the preset, for messages
 * @throws PresetError if the preset isn't linked or can't be used
 */
export function loadLinkedPreset(name, projectRoot, changeName) {
    const links = readPresetLinks(projectRoot);
    const link = links.find(({ use }) => use.includes(name));
    if (!link) {
        const linked = links.flatMap(({ use }) => use);
        const shownName = sanitizeInline(name, 100);
        throw new PresetError((changeName === undefined
            ? `There's no linked preset named '${shownName}'. `
            : `Change '${sanitizeInline(changeName, 100)}' uses the preset '${shownName}', which isn't linked. `) +
            (linked.length > 0
                ? `Linked presets: ${linked.join(', ')}.`
                : "This project doesn't link any presets."), 'preset_not_linked', {
            target: 'preset',
            fix: `${changeName === undefined ? 'Link it' : 'Link it again'} with: openspec preset add ${isKebabId(name) ? name : '<preset>'} <repo-or-path>`,
        });
    }
    return readPreset(name, findPresetCollection(link));
}
/** Loads every preset that a project links, in order. */
export function loadLinkedPresets(projectRoot) {
    return readPresetLinks(projectRoot).flatMap((link) => {
        const collection = findPresetCollection(link);
        return link.use.map((name) => readPreset(name, collection));
    });
}
/**
 * Stops if a repo that only points to a store links presets itself. The
 * store's config.yaml decides which presets are linked, so these would be
 * ignored.
 */
export function assertPointerLinksNoPresets(pointerRoot, storeId) {
    const filePath = resolveConfigFilePath(pointerRoot);
    if (filePath === null) {
        return;
    }
    let config;
    try {
        config = parseDocument(fs.readFileSync(filePath, 'utf-8')).contents;
    }
    catch {
        return;
    }
    if (isMap(config) && config.has('presets')) {
        throw new PresetError(`${filePath} only points to the store '${storeId}', so its presets would be ignored.`, 'preset_link_invalid', { target: 'config.presets', fix: "Move presets to the store's openspec/config.yaml." });
    }
}
/** Finds a link's preset collection on this machine. */
export function findPresetCollection(link) {
    if (isRepoLink(link)) {
        const dir = presetCollectionDir(link.repo, link.sha);
        if (!isDirectory(dir)) {
            throw new PresetError(`The preset collection ${link.repo} isn't downloaded yet.`, 'preset_collection_missing', { target: 'config.presets', fix: 'Download it with: openspec list' });
        }
        return { name: link.repo, dir, downloaded: true };
    }
    if (!path.isAbsolute(link.path) || !isDirectory(link.path)) {
        throw new PresetError(`The preset collection at ${link.path} isn't on this machine.`, 'preset_collection_missing', {
            target: 'config.presets',
            fix: `To link its presets from a git repo instead, run: openspec preset add ${link.use.join(' ')} <repo>`,
        });
    }
    return { name: link.path, dir: link.path, downloaded: false };
}
/** Whether there's a folder there that this user can see. */
export function isDirectory(dir) {
    try {
        return fs.statSync(dir).isDirectory();
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=project.js.map