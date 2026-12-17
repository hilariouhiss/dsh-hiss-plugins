/**
 * Read one bundled SKILL.md file and split its frontmatter from its body.
 * Only the fields needed for runtime skill registration are parsed: `name`
 * and a single-line or folded/literal block `description`.
 * @module dsh-hiss-plugins/skill-file
 */
import { readFileSync } from "node:fs";

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/u;

function unquote(value) {
	if (value.length >= 2 && (value.startsWith("\"") && value.endsWith("\"") || value.startsWith("'") && value.endsWith("'"))) {
		return value.slice(1, -1);
	}
	return value;
}

function descriptionOf(frontmatter, path) {
	const header = /^description:\s*(.*)$/mu.exec(frontmatter);
	if (!header) throw new Error(`missing skill description: ${path}`);
	const first = header[1].trim();
	if (!/^[>|][+-]?$/u.test(first)) {
		const value = unquote(first);
		if (value.length === 0) throw new Error(`missing skill description: ${path}`);
		return value;
	}
	const lines = frontmatter.split(/\r?\n/u);
	const start = lines.findIndex((line) => /^description:\s*/u.test(line));
	const block = [];
	for (let index = start + 1; index < lines.length; index += 1) {
		const line = lines[index];
		if (/^\s+$/u.test(line)) {
			block.push("");
			continue;
		}
		if (!/^\s+/u.test(line)) break;
		block.push(line.trim());
	}
	const value = block.join(first.startsWith("|") ? "\n" : " ").trim();
	if (value.length === 0) throw new Error(`missing skill description: ${path}`);
	return value;
}

/**
 * Parse one bundled skill file.
 * @param {string} path absolute path to SKILL.md.
 * @returns {{ name: string, description: string, content: string }} parsed fields.
 */
export function parseSkillFile(path) {
	const raw = readFileSync(path, "utf8");
	const match = FRONTMATTER.exec(raw);
	if (!match) throw new Error(`invalid skill file: ${path}`);
	const name = /^name:\s*(.+)$/mu.exec(match[1])?.[1]?.trim();
	if (!name) throw new Error(`missing skill name: ${path}`);
	const description = descriptionOf(match[1], path);
	const content = match[2].trim();
	if (content.length === 0) throw new Error(`empty skill content: ${path}`);
	return { name, description, content };
}
