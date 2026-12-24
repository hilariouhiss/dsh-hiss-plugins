/**
 * Deterministic Conventional Commits message validation.
 * Pure functions only: no process, filesystem, or network access.
 * @module dsh-hiss-work/conventions/commit
 */

/** The lowercase header types a commit message may use. */
export const COMMIT_TYPES = ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"];

const ALLOWED_TYPES = COMMIT_TYPES.join(", ");
const HEADER = /^([A-Za-z][A-Za-z0-9-]*)(?:\(([^()\s]+)\))?(!)?: (\S.*)$/u;
const LOOSE_HEADER = /^([A-Za-z][A-Za-z0-9-]*)(?:\([^()\s]+\))?!?:/u;
const AUTO_HEADERS = ["Merge ", 'Revert "', "fixup! ", "squash! ", "amend! "];
const BREAKING_PREFIX = /^breaking[ -]change/iu;
const BREAKING_FOOTER = /^BREAKING[ -]CHANGE: \S.*$/u;

/**
 * Validate one commit message.
 * @param {string} text - the raw commit message (file or stdin contents).
 * @returns {{ ok: boolean, errors: Array<{ line?: number, rule: string, message: string }> }} the validation result.
 */
export function validateCommitMessage(text) {
	const lines = String(text ?? "")
		.split(/\r?\n/u)
		.map((content, index) => ({ content, line: index + 1 }))
		.filter((entry) => !entry.content.startsWith("#"));
	const headerEntry = lines.find((entry) => entry.content.trim() !== "");
	if (headerEntry === undefined) {
		return { ok: false, errors: [{ rule: "empty", message: "commit message is empty" }] };
	}
	const header = headerEntry.content;
	if (AUTO_HEADERS.some((prefix) => header.startsWith(prefix))) {
		return { ok: true, errors: [] };
	}
	const errors = [];
	const match = HEADER.exec(header);
	const type = match?.[1] ?? LOOSE_HEADER.exec(header)?.[1];
	if (type !== undefined && !COMMIT_TYPES.includes(type)) {
		const message = COMMIT_TYPES.includes(type.toLowerCase())
			? `type "${type}" must be lowercase and one of: ${ALLOWED_TYPES}`
			: `unknown type "${type}"; allowed types: ${ALLOWED_TYPES}`;
		errors.push({ line: headerEntry.line, rule: "type", message });
	} else if (match === null) {
		errors.push({
			line: headerEntry.line,
			rule: "header",
			message: `invalid commit header "${header}"; expected <type>[(scope)][!]: <description> with a lowercase type from: ${ALLOWED_TYPES}`,
		});
	}
	const rest = lines.slice(lines.indexOf(headerEntry) + 1);
	const firstContent = rest.find((entry) => entry.content.trim() !== "");
	if (firstContent !== undefined) {
		const afterHeader = rest[0];
		if (afterHeader === undefined || afterHeader.content.trim() !== "") {
			errors.push({
				line: afterHeader?.line ?? firstContent.line,
				rule: "blank-line",
				message: "missing blank line after header; separate the body from the header with an empty line",
			});
		}
	}
	for (const entry of rest) {
		const trimmed = entry.content.trim();
		if (trimmed === "" || !BREAKING_PREFIX.test(trimmed) || BREAKING_FOOTER.test(trimmed)) continue;
		errors.push({
			line: entry.line,
			rule: "breaking-change",
			message: `malformed breaking-change footer "${trimmed}"; write exactly "BREAKING CHANGE: <text>" or "BREAKING-CHANGE: <text>"`,
		});
	}
	return { ok: errors.length === 0, errors };
}
