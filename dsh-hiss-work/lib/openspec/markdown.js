/**
 * Markdown readers and writers for main specs, delta specs and tasks.
 * Keeps the on-disk requirement, scenario, purpose and delta section shapes.
 * @module dsh-hiss-work/openspec/markdown
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const REQUIREMENT_HEADER = /^###\s+Requirement:\s*(.*?)\s*$/iu;
export const SCENARIO_HEADER = /^####\s+Scenario:\s*(.*?)\s*$/iu;
const ANY_HEADING = /^(#{1,6})\s+/u;

/** Normalize a requirement name for matching: trimmed, single spaces, case-folded. */
export function normalizeName(name) {
	return String(name).trim().replace(/\s+/gu, " ");
}

/** Case-insensitive matching key for a requirement name. */
export function nameKey(name) {
	return normalizeName(name).toLowerCase();
}

/** Split normalized LF lines without a BOM. */
export function toLines(text) {
	return String(text).replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n").split("\n");
}

/** Strip HTML comments (used for measuring authored purpose text). */
export function stripComments(text) {
	return String(text).replace(/<!--[\s\S]*?(?:--!?>|$)/gu, "").replace(/\s+/gu, " ").trim();
}

/** Split a document into top-level `## ` sections with positional indexes. */
export function topLevelSections(lines) {
	const sections = [];
	let current = null;
	for (let index = 0; index < lines.length; index++) {
		const match = lines[index].match(/^##\s+(.+?)\s*$/u);
		if (!match) continue;
		if (current) {
			current.bodyEnd = index;
			sections.push(current);
		}
		current = {
			title: match[1].trim(),
			headingIndex: index,
			headingLine: lines[index],
			bodyStart: index + 1,
			bodyEnd: lines.length,
		};
	}
	if (current) sections.push(current);
	return sections;
}

/**
 * Parse one requirement block into name, description text, scenarios and raw text.
 * @param {string} raw requirement block beginning with `### Requirement:`.
 * @returns {{name: string, text: string, scenarios: {name: string, rawText: string}[], raw: string}} parsed block.
 */
export function parseRequirementBlock(raw) {
	const lines = toLines(raw);
	const header = lines[0]?.match(REQUIREMENT_HEADER);
	const name = header ? normalizeName(header[1]) : "";
	const scenarios = [];
	const firstScenarioIndex = lines.findIndex((line, index) => index > 0 && SCENARIO_HEADER.test(line));
	const textEnd = firstScenarioIndex === -1 ? lines.length : firstScenarioIndex;
	const text = lines.slice(1, textEnd).join("\n").trim();
	for (let index = 1; index < lines.length; index++) {
		const match = lines[index].match(SCENARIO_HEADER);
		if (!match) continue;
		let end = index + 1;
		while (end < lines.length && !SCENARIO_HEADER.test(lines[end]) && !/^#{1,3}\s+/u.test(lines[end])) end++;
		scenarios.push({
			name: normalizeName(match[1]),
			rawText: lines.slice(index + 1, end).join("\n").trim(),
		});
		index = end - 1;
	}
	return { name, text, scenarios, raw: lines.join("\n").trimEnd() };
}

function requirementBlocksIn(lines) {
	const blocks = [];
	let index = 0;
	while (index < lines.length) {
		const header = lines[index].match(REQUIREMENT_HEADER);
		if (!header) {
			index++;
			continue;
		}
		const start = index;
		index++;
		while (index < lines.length && !REQUIREMENT_HEADER.test(lines[index]) && !/^#{1,3}\s+/u.test(lines[index])) index++;
		const raw = lines.slice(start, index).join("\n").trimEnd();
		const parsed = parseRequirementBlock(raw);
		blocks.push({ ...parsed, raw, startLine: start });
	}
	return blocks;
}

/**
 * Parse a main spec document.
 * @param {string} text spec markdown.
 * @returns {object} parsed spec with positional data for merging.
 */
export function parseSpec(text) {
	const lines = toLines(text);
	const sections = topLevelSections(lines);
	const purposeSection = sections.find((section) => section.title.toLowerCase() === "purpose");
	const requirementsSection = sections.find((section) => section.title.toLowerCase() === "requirements");
	const purpose = purposeSection ? lines.slice(purposeSection.bodyStart, purposeSection.bodyEnd).join("\n").trim() : "";
	let requirements = [];
	let requirementsPreamble = "";
	let firstRequirementLine = -1;
	if (requirementsSection) {
		const bodyLines = lines.slice(requirementsSection.bodyStart, requirementsSection.bodyEnd);
		const firstIndex = bodyLines.findIndex((line) => REQUIREMENT_HEADER.test(line));
		requirements = requirementBlocksIn(bodyLines);
		firstRequirementLine = firstIndex === -1 ? requirementsSection.bodyEnd : requirementsSection.bodyStart + firstIndex;
		requirementsPreamble = lines.slice(requirementsSection.bodyStart, firstRequirementLine).join("\n").trim();
	}
	const beforeText = requirementsSection ? lines.slice(0, requirementsSection.headingIndex).join("\n") : lines.join("\n");
	const afterText = requirementsSection ? lines.slice(requirementsSection.bodyEnd).join("\n") : "";
	return {
		lines,
		title: lines.find((line) => /^#\s+/u.test(line)) ?? "",
		purpose,
		sections,
		requirementsSection,
		requirements,
		requirementsPreamble,
		firstRequirementLine,
		beforeText: beforeText.trimEnd(),
		afterText: afterText.trim(),
		hasRequirementsSection: Boolean(requirementsSection),
		hasOtherAuthoredContent: hasOtherAuthoredContent(sections, requirementsSection, requirementsPreamble, afterText, lines),
	};
}

function hasOtherAuthoredContent(sections, requirementsSection, preamble, afterText, lines) {
	if (preamble.trim()) return true;
	if (afterText.trim()) return true;
	for (const section of sections) {
		if (section === requirementsSection) continue;
		if (section.title.toLowerCase() === "purpose") continue;
		const body = lines.slice(section.bodyStart, section.bodyEnd).join("\n").trim();
		if (body) return true;
	}
	return false;
}

/**
 * Render a main spec from the original document and the resulting requirement blocks.
 * @param {ReturnType<typeof parseSpec>} spec parsed original spec.
 * @param {{name: string, raw: string}[]} blocks resulting requirement blocks.
 * @param {string} [originalText] original source used when the spec has no requirements section.
 * @returns {string} main spec markdown.
 */
export function renderSpec(spec, blocks, originalText = "") {
	const body = blocks.map((block) => block.raw.trimEnd()).join("\n\n");
	if (!spec.hasRequirementsSection) {
		const base = (originalText || spec.lines.join("\n")).trimEnd();
		return `${base}${base ? "\n\n" : ""}## Requirements\n\n${body}\n`.replace(/\n{3,}/gu, "\n\n");
	}
	const parts = [spec.beforeText];
	parts.push(spec.requirementsSection.headingLine);
	const inner = [spec.requirementsPreamble, body].filter((part) => part.trim() !== "").join("\n\n");
	if (inner) parts.push(inner);
	if (spec.afterText) parts.push(spec.afterText);
	return parts.filter((part) => part !== "").join("\n\n").trimEnd() + "\n";
}

/** Build a main spec skeleton for a new capability. */
export function buildSpecSkeleton(name, purpose, blocks) {
	const purposeText = purpose && stripComments(purpose) ? purpose.trim() : "TBD - Update Purpose after archive.";
	const body = blocks.map((block) => block.raw.trimEnd()).join("\n\n");
	return [`# ${name} Specification`, "", "## Purpose", "", purposeText, "", "## Requirements", "", body, ""].join("\n").replace(/\n{3,}/gu, "\n\n").trimEnd() + "\n";
}

const DELTA_SECTIONS = new Map([
	["purpose", "purpose"],
	["added requirements", "added"],
	["modified requirements", "modified"],
	["removed requirements", "removed"],
	["renamed requirements", "renamed"],
]);

function parseRenamedLines(lines, startLine) {
	const renamed = [];
	const unpaired = [];
	let pending = null;
	for (let index = 0; index < lines.length; index++) {
		const fromMatch = lines[index].match(/^\s*[-*+]?\s*FROM:\s*`?###\s*Requirement:\s*(.+?)`?\s*$/iu);
		const toMatch = lines[index].match(/^\s*[-*+]?\s*TO:\s*`?###\s*Requirement:\s*(.+?)`?\s*$/iu);
		if (fromMatch) {
			if (pending) unpaired.push({ side: "FROM", name: pending.name, line: pending.line });
			pending = { name: normalizeName(fromMatch[1]), line: startLine + index };
		} else if (toMatch) {
			const to = normalizeName(toMatch[1]);
			if (!pending) unpaired.push({ side: "TO", name: to, line: startLine + index });
			else {
				renamed.push({ from: pending.name, to, line: pending.line });
				pending = null;
			}
		}
	}
	if (pending) unpaired.push({ side: "FROM", name: pending.name, line: pending.line });
	return { renamed, unpaired };
}

/**
 * Parse a change delta spec.
 * @param {string} text delta markdown.
 * @returns {object} parsed delta.
 */
export function parseDelta(text) {
	const lines = toLines(text);
	const sections = topLevelSections(lines);
	const result = {
		lines,
		purpose: null,
		unknownSections: [],
		added: [],
		modified: [],
		removed: [],
		renamed: [],
		unpairedRenames: [],
		badHeadings: [],
		hasOperations: false,
	};
	for (const section of sections) {
		const kind = DELTA_SECTIONS.get(section.title.toLowerCase());
		const bodyLines = lines.slice(section.bodyStart, section.bodyEnd);
		if (!kind) {
			result.unknownSections.push({ title: section.title, line: section.headingIndex + 1 });
			continue;
		}
		if (kind === "purpose") {
			result.purpose = bodyLines.join("\n").trim();
			continue;
		}
		if (kind === "added" || kind === "modified") {
			for (let index = 0; index < bodyLines.length; index++) {
				const line = bodyLines[index];
				if (/^###\s+/u.test(line) && !REQUIREMENT_HEADER.test(line)) {
					result.badHeadings.push({ heading: line.trim(), section: section.title, line: section.bodyStart + index + 1 });
				}
			}
			const blocks = requirementBlocksIn(bodyLines).map((block) => ({
				...block,
				line: section.bodyStart + block.startLine + 1,
			}));
			if (kind === "added") result.added.push(...blocks);
			else result.modified.push(...blocks);
		} else if (kind === "removed") {
			for (let index = 0; index < bodyLines.length; index++) {
				const line = bodyLines[index];
				const header = line.match(REQUIREMENT_HEADER);
				const bullet = line.match(/^\s*[-*+]\s+`?###\s*Requirement:\s*(.+?)`?\s*$/iu);
				if (header && header[1].trim()) {
					result.removed.push({ name: normalizeName(header[1]), line: section.bodyStart + index + 1 });
				} else if (bullet) {
					result.removed.push({ name: normalizeName(bullet[1]), line: section.bodyStart + index + 1 });
				} else if (/^###\s+/u.test(line)) {
					result.badHeadings.push({ heading: line.trim(), section: section.title, line: section.bodyStart + index + 1 });
				}
			}
		} else if (kind === "renamed") {
			const parsed = parseRenamedLines(bodyLines, section.bodyStart + 1);
			result.renamed.push(...parsed.renamed);
			result.unpairedRenames.push(...parsed.unpaired);
		}
	}
	result.hasOperations =
		result.added.length + result.modified.length + result.removed.length + result.renamed.length > 0;
	return result;
}

/**
 * Parse task checkboxes from tasks.md.
 * @param {string} text tasks markdown.
 * @param {string} sourcePath absolute tasks file path.
 * @returns {{id: string, description: string, done: boolean, sourcePath: string, line: number}[]} tasks.
 */
export function parseTasks(text, sourcePath = "tasks.md") {
	const tasks = [];
	const lines = toLines(text);
	for (let index = 0; index < lines.length; index++) {
		const match = lines[index].match(/^\s*[-*+]\s+\[([^\]]*)\]\s*(.*)$/u);
		if (!match) continue;
		const description = match[2].trim();
		const number = description.match(/^(\d+(?:\.\d+)*)\b/u);
		tasks.push({
			id: number ? number[1] : String(tasks.length + 1),
			description,
			done: match[1].trim().toLowerCase() === "x",
			sourcePath,
			line: index + 1,
		});
	}
	return tasks;
}

/**
 * Discover `spec.md` files under a specs directory.
 * @param {string} specsDir absolute directory.
 * @returns {{id: string, file: string}[]} capability ids and absolute paths sorted by id.
 */
export function discoverSpecFiles(specsDir) {
	const found = [];
	const walk = (directory) => {
		if (!existsSync(directory)) return;
		let entries;
		try {
			entries = readdirSync(directory, { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			const full = join(directory, entry.name);
			if (entry.isDirectory()) {
				walk(full);
			} else if (entry.isFile() && entry.name === "spec.md") {
				const rel = relative(specsDir, directory).split(sep).join("/");
				if (rel) found.push({ id: rel, file: full });
			}
		}
	};
	try {
		if (existsSync(specsDir) && statSync(specsDir).isDirectory()) walk(specsDir);
	} catch {
		return [];
	}
	return found.sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Read and parse a main spec file.
 * @param {string} file absolute spec.md path.
 * @returns {ReturnType<typeof parseSpec> & {source: string}} parsed spec.
 */
export function readSpecFile(file) {
	const source = readFileSync(file, "utf8");
	return { ...parseSpec(source), source };
}
