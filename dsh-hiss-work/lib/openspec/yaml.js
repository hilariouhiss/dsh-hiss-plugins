/**
 * Minimal YAML reader for the documented OpenSpec configuration subset:
 * comments, `key: value` scalars, `|` and `>` block scalars, and nested
 * maps/lists under `rules` and `operations`. Anything else is an error naming
 * the file and key; the reader never guesses.
 * @module dsh-hiss-work/openspec/yaml
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { OpenspecError } from "./errors.js";

export const SCHEMA_NAME = "spec-driven";
const CONFIG_KEYS = ["schema", "skillsScope", "context", "rules", "operations"];
const CHANGE_META_KEYS = ["schema", "created", "skip_specs", "retire_capabilities"];

function isPlainMap(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Parse the documented YAML subset.
 * @param {string} text file content.
 * @param {string} file display name used in errors.
 * @returns {Record<string, unknown>} parsed mapping.
 */
export function parseYaml(text, file = "yaml") {
	const rawLines = String(text).replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n").split("\n");
	let pos = 0;
	let lastKey = "<root>";

	const fail = (key, message, line) => {
		throw new OpenspecError(
			"unsupported_yaml",
			`${file}: ${message} at key "${key}" (line ${line})`,
			"Use only key: value scalars, | or > block scalars, and nested maps/lists.",
		);
	};

	const analyze = (lineNo) => {
		const raw = rawLines[lineNo - 1];
		if (raw === undefined) return null;
		if (/^[ \t]*$/u.test(raw)) return null;
		const indentMatch = raw.match(/^[ \t]*/u)[0];
		if (indentMatch.includes("\t")) fail(lastKey, "tab indentation is not supported", lineNo);
		let content = raw.slice(indentMatch.length);
		if (content.startsWith("#")) return null;
		// Strip an inline comment that is preceded by whitespace and outside quotes.
		let quote = null;
		for (let index = 0; index < content.length; index++) {
			const char = content[index];
			if (quote) {
				if (char === "\\" && quote === '"') index++;
				else if (char === quote) quote = null;
			} else if (char === '"' || char === "'") {
				quote = char;
			} else if (char === "#" && index > 0 && /\s/u.test(content[index - 1])) {
				content = content.slice(0, index);
				break;
			}
		}
		content = content.replace(/[ \t]+$/u, "");
		if (content === "") return null;
		return { indent: indentMatch.length, content, lineNo };
	};

	const findNext = (from) => {
		for (let lineNo = from; lineNo <= rawLines.length; lineNo++) {
			const info = analyze(lineNo);
			if (info) return { ...info, next: lineNo + 1 };
		}
		return null;
	};

	const parseScalar = (value, key, lineNo) => {
		const trimmed = value.trim();
		if (/^["']/u.test(trimmed)) {
			const double = trimmed.match(/^"((?:[^"\\]|\\.)*)"\s*$/u);
			if (double) {
				try {
					return JSON.parse(`"${double[1]}"`);
				} catch {
					fail(key, "invalid quoted string", lineNo);
				}
			}
			const single = trimmed.match(/^'((?:[^']|'')*)'\s*$/u);
			if (single) return single[1].replaceAll("''", "'");
			fail(key, "unterminated or invalid quoted string", lineNo);
		}
		if (/^[\[{&*!|>@`%]/u.test(trimmed)) fail(key, `unsupported YAML syntax "${trimmed}"`, lineNo);
		if (trimmed.includes(": ") || trimmed.endsWith(":")) fail(key, `unsupported YAML syntax "${trimmed}"`, lineNo);
		if (trimmed === "true") return true;
		if (trimmed === "false") return false;
		if (trimmed === "null" || trimmed === "~") return null;
		return trimmed;
	};

	const parseBlockScalar = (keyLineNo, keyIndent, indicator, key) => {
		const collected = [];
		let lineNo = keyLineNo + 1;
		let baseIndent = null;
		for (; lineNo <= rawLines.length; lineNo++) {
			const raw = rawLines[lineNo - 1];
			if (/^[ \t]*$/u.test(raw)) {
				collected.push("");
				continue;
			}
			const indentMatch = raw.match(/^[ \t]*/u)[0];
			if (indentMatch.includes("\t")) fail(key, "tab indentation is not supported", lineNo);
			if (indentMatch.length <= keyIndent) break;
			if (baseIndent === null) baseIndent = indentMatch.length;
			if (indentMatch.length < baseIndent) fail(key, "inconsistent block scalar indentation", lineNo);
			collected.push(raw.slice(baseIndent));
		}
		while (collected.length > 0 && collected[collected.length - 1] === "") collected.pop();
		const chomp = indicator.endsWith("-");
		const literal = indicator.startsWith("|");
		let value;
		if (literal) {
			value = collected.join("\n");
		} else {
			value = "";
			for (const line of collected) {
				if (line === "") value += "\n";
				else {
					if (value !== "" && !value.endsWith("\n")) value += " ";
					value += line;
				}
			}
		}
		if (!chomp && collected.length > 0) value += "\n";
		return { value, next: lineNo };
	};

	const parseSequence = (indent, key) => {
		const items = [];
		while (true) {
			const info = findNext(pos);
			if (!info || info.indent < indent) break;
			if (info.indent > indent) fail(key, "unexpected indentation", info.lineNo);
			if (!/^-(?:\s+|$)/u.test(info.content)) break;
			const rest = info.content.replace(/^-\s*/u, "");
			pos = info.next;
			if (rest === "") {
				const nested = findNext(pos);
				if (nested && nested.indent > indent) {
					pos = nested.lineNo;
					items.push(parseBlock(nested.indent, key));
				} else {
					items.push(null);
				}
				continue;
			}
			if (/^[A-Za-z0-9_.-]+:\s/u.test(rest)) fail(key, "mappings inside lists are not supported", info.lineNo);
			items.push(parseScalar(rest, key, info.lineNo));
			const after = findNext(pos);
			if (after && after.indent > indent) fail(key, "unexpected indentation", after.lineNo);
		}
		return items;
	};

	const parseMap = (indent, prefix) => {
		const map = {};
		while (true) {
			const info = findNext(pos);
			if (!info || info.indent < indent) break;
			if (info.indent > indent) fail(lastKey, "unexpected indentation", info.lineNo);
			if (/^-(?:\s+|$)/u.test(info.content)) fail(lastKey, "unexpected list item", info.lineNo);
			const match = info.content.match(/^([A-Za-z0-9_.-]+):(?:[ \t]+(.*))?$/u);
			if (!match) {
				const guess = info.content.split(":")[0].trim() || "<root>";
				fail(prefix ? `${prefix}.${guess}` : guess, "unsupported YAML syntax", info.lineNo);
			}
			const key = match[1];
			const fullKey = prefix ? `${prefix}.${key}` : key;
			if (Object.hasOwn(map, key)) fail(fullKey, "duplicate key", info.lineNo);
			const rawValue = (match[2] ?? "").trim();
			pos = info.next;
			lastKey = fullKey;
			if (rawValue === "|" || rawValue === ">" || rawValue === "|-" || rawValue === ">-") {
				const block = parseBlockScalar(info.lineNo, indent, rawValue, fullKey);
				map[key] = block.value;
				pos = block.next;
				continue;
			}
			if (rawValue !== "") {
				map[key] = parseScalar(rawValue, fullKey, info.lineNo);
				continue;
			}
			const nested = findNext(pos);
			if (nested && nested.indent > indent) {
				pos = nested.lineNo;
				map[key] = parseBlock(nested.indent, fullKey);
			} else {
				map[key] = null;
			}
		}
		return map;
	};

	const parseBlock = (indent, key) => {
		const info = findNext(pos);
		if (info && /^-(?:\s+|$)/u.test(info.content)) return parseSequence(indent, key);
		return parseMap(indent, key);
	};

	const first = findNext(1);
	if (!first) return {};
	if (first.indent !== 0) fail("<root>", "unexpected indentation", first.lineNo);
	if (/^-(?:\s+|$)/u.test(first.content)) fail("<root>", "top-level lists are not supported", first.lineNo);
	const result = parseMap(0, "");
	const leftover = findNext(pos);
	if (leftover) fail(lastKey, "unexpected content", leftover.lineNo);
	return result;
}

function configError(file, key, message, code = "unsupported_config") {
	return new OpenspecError(
		code,
		`${file}: ${message} at key "${key}"`,
		"Check openspec/config.yaml against the documented schema, skillsScope, context, rules and operations keys.",
	);
}

function checkSchema(file, value) {
	const schema = value ?? SCHEMA_NAME;
	if (schema !== SCHEMA_NAME) {
		throw new OpenspecError(
			"unsupported_schema",
			`${file}: unsupported schema "${String(schema)}" at key "schema"`,
			`Use schema: ${SCHEMA_NAME}.`,
		);
	}
	return schema;
}

function stringList(file, key, value) {
	if (value === null || value === undefined) return [];
	if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
		throw configError(file, key, "expected a list of strings");
	}
	return value;
}

/**
 * Read and validate openspec/config.yaml under a project root.
 * @param {string} root project root directory.
 * @returns {{schema: string, skillsScope: string | null, context: string, rules: Record<string, string[]>, operations: Record<string, {guidance: string[]}>}} normalized config.
 */
export function loadConfig(root) {
	const file = "openspec/config.yaml";
	const fullPath = join(root, "openspec", "config.yaml");
	const parsed = existsSync(fullPath) ? parseYaml(readFileSync(fullPath, "utf8"), file) : {};
	if (!isPlainMap(parsed)) throw configError(file, "<root>", "expected a mapping");
	for (const key of Object.keys(parsed)) {
		if (!CONFIG_KEYS.includes(key)) throw configError(file, key, "unsupported configuration key");
	}
	const schema = checkSchema(file, parsed.schema);
	let skillsScope = null;
	if (parsed.skillsScope !== undefined && parsed.skillsScope !== null) {
		if (typeof parsed.skillsScope !== "string") throw configError(file, "skillsScope", "expected a string");
		skillsScope = parsed.skillsScope;
	}
	let context = "";
	if (parsed.context !== undefined && parsed.context !== null) {
		if (typeof parsed.context !== "string") throw configError(file, "context", "expected a string");
		context = parsed.context;
	}
	const rules = {};
	if (parsed.rules !== undefined && parsed.rules !== null) {
		if (!isPlainMap(parsed.rules)) throw configError(file, "rules", "expected a mapping of artifact ids to lists");
		for (const [artifactId, value] of Object.entries(parsed.rules)) {
			rules[artifactId] = stringList(file, `rules.${artifactId}`, value);
		}
	}
	const operations = {};
	if (parsed.operations !== undefined && parsed.operations !== null) {
		if (!isPlainMap(parsed.operations)) throw configError(file, "operations", "expected a mapping of operations");
		for (const [operation, value] of Object.entries(parsed.operations)) {
			if (!isPlainMap(value)) throw configError(file, `operations.${operation}`, "expected a mapping");
			for (const nestedKey of Object.keys(value)) {
				if (nestedKey !== "guidance") throw configError(file, `operations.${operation}.${nestedKey}`, "unsupported operation key");
			}
			operations[operation] = { guidance: stringList(file, `operations.${operation}.guidance`, value.guidance) };
		}
	}
	return { schema, skillsScope, context, rules, operations };
}

/**
 * Read and validate a change's .openspec.yaml.
 * @param {string} root project root directory.
 * @param {string} name change name.
 * @returns {{schema: string, created: string | null, skip_specs: boolean, retire_capabilities: boolean, exists: boolean}} normalized metadata.
 */
export function loadChangeMeta(root, name) {
	const file = `openspec/changes/${name}/.openspec.yaml`;
	const fullPath = join(root, "openspec", "changes", name, ".openspec.yaml");
	if (!existsSync(fullPath)) {
		return { schema: loadConfig(root).schema, created: null, skip_specs: false, retire_capabilities: false, exists: false };
	}
	const parsed = parseYaml(readFileSync(fullPath, "utf8"), file);
	if (!isPlainMap(parsed)) throw configError(file, "<root>", "expected a mapping");
	for (const key of Object.keys(parsed)) {
		if (!CHANGE_META_KEYS.includes(key)) {
			throw new OpenspecError(
				"unsupported_config",
				`${file}: unsupported key "${key}"`,
				"Use only schema, created, skip_specs and retire_capabilities.",
			);
		}
	}
	const schema = checkSchema(file, parsed.schema);
	let created = null;
	if (parsed.created !== undefined && parsed.created !== null) {
		if (typeof parsed.created !== "string") throw configError(file, "created", "expected a date string");
		created = parsed.created;
	}
	const booleanKey = (key) => {
		const value = parsed[key];
		if (value === undefined || value === null) return false;
		if (typeof value !== "boolean") throw configError(file, key, "expected true or false");
		return value;
	};
	return {
		schema,
		created,
		skip_specs: booleanKey("skip_specs"),
		retire_capabilities: booleanKey("retire_capabilities"),
		exists: true,
	};
}
