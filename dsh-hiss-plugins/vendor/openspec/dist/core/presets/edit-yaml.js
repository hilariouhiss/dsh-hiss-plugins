/**
 * Edits settings in YAML files that people write, such as openspec/config.yaml.
 * The rest of the file keeps its exact text, comments included.
 */
import { isDeepStrictEqual } from 'node:util';
import { isMap, isScalar, parseDocument } from 'yaml';
import { PresetError } from './errors.js';
/** The text of a top-level setting, such as "schema: tdd\n". Null if it isn't set. */
export function settingText(filePath, source, key) {
    const span = findSetting(parse(filePath, source), source, key);
    return span && source.slice(span.start, span.end);
}
/**
 * Replaces, adds or removes top-level settings. New ones go at the top.
 *
 * @param changes - The new text for each setting, or null to remove it
 * @returns The file's new text
 * @throws PresetError if the file can't be edited safely
 */
export function changeSettings(filePath, source, changes) {
    const doc = parse(filePath, source);
    if (doc.contents !== null && (!isMap(doc.contents) || doc.contents.flow)) {
        throw cannotEdit(filePath);
    }
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    const added = [];
    const edits = [];
    for (const [key, change] of Object.entries(changes)) {
        const text = change === null ? '' : `${change.trimEnd()}\n`.replace(/\r?\n/g, newline);
        const span = findSetting(doc, source, key);
        if (span) {
            edits.push({ ...span, text });
        }
        else if (text) {
            added.push(text);
        }
    }
    let edited = source;
    for (const { start, end, text } of edits.sort((a, b) => b.start - a.start)) {
        const before = edited.slice(0, start);
        let after = edited.slice(end);
        if (!text && /(?:^|\n\r?\n)$/.test(before)) {
            after = after.replace(/^(?:[ \t]*\r?\n)+/, ''); // Leave one blank line, not two.
        }
        edited = before + text + after;
    }
    if (added.length > 0) {
        const top = FILE_START.exec(source)[0].length;
        const before = edited.slice(0, top);
        const after = edited.slice(top).replace(/^(?:[ \t]*\r?\n)+/, '');
        edited = before + [...added, ...(after ? [after] : [])].join(newline);
    }
    const expected = { ...toObject(filePath, source) };
    for (const [key, change] of Object.entries(changes)) {
        delete expected[key];
        Object.assign(expected, toObject(filePath, change ?? ''));
    }
    if (!isDeepStrictEqual({ ...toObject(filePath, edited) }, expected)) {
        throw cannotEdit(filePath);
    }
    return edited;
}
/** Replaces a setting whose value is text, keeping any comment after it. */
export function replaceSetting(filePath, source, key, newKey, value) {
    const doc = parseDocument(settingText(filePath, source, key) ?? '');
    const pair = isMap(doc.contents) ? doc.contents.items[0] : undefined;
    if (!isScalar(pair?.key) || !isScalar(pair.value)) {
        throw cannotEdit(filePath);
    }
    pair.key.value = newKey;
    pair.value.value = value;
    return changeSettings(filePath, source, { [key]: doc.toString({ lineWidth: 0 }) });
}
/** For YAML that's valid but that OpenSpec doesn't know how to edit. */
export function cannotEdit(filePath) {
    return new PresetError(`Couldn't edit ${filePath} automatically.`, 'preset_edit_failed', {
        fix: 'Edit it by hand.',
    });
}
function parse(filePath, source) {
    const doc = parseDocument(source);
    if (doc.errors.length > 0) {
        throw new PresetError(`Couldn't read ${filePath}: ${doc.errors[0].message.split('\n')[0]}`, 'preset_edit_failed', { fix: `Fix the YAML in ${filePath}.` });
    }
    return doc;
}
function toObject(filePath, source) {
    try {
        const value = parse(filePath, source).toJS();
        return value !== null && typeof value === 'object' ? value : {};
    }
    catch {
        throw cannotEdit(filePath); // For example, an edit removed an anchor that's used elsewhere.
    }
}
/** The start of a file: a byte order mark, anything up to "---", and a comment with a blank line after it. */
const FILE_START = /^\uFEFF?(?:(?:(?:[ \t]*#.*|%.*|[ \t]*)\r?\n)*---(?!\S).*(?:\r?\n|$))?(?:(?:[ \t]*#.*\r?\n)+(?:[ \t]*\r?\n)+)?/;
function findSetting(doc, source, key) {
    if (!isMap(doc.contents)) {
        return null;
    }
    const pair = doc.contents.items.find((item) => isScalar(item.key) && item.key.value === key);
    if (!pair) {
        return null;
    }
    const [start, , keyEnd] = pair.key.range;
    const valueEnd = pair.value?.range?.[2] ?? keyEnd;
    const lineEnd = source.indexOf('\n', valueEnd - 1);
    const lines = source.slice(start, lineEnd === -1 ? undefined : lineEnd + 1).split(/(?<=\n)/);
    // A comment that isn't indented belongs to whatever comes next.
    while (lines.length > 1 && /^(?:#|\s*$)/.test(lines[lines.length - 1])) {
        lines.pop();
    }
    return { start, end: start + lines.join('').length };
}
//# sourceMappingURL=edit-yaml.js.map