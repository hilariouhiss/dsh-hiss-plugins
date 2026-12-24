/**
 * Deterministic Keep a Changelog structure validation.
 * Pure functions only: no process, filesystem, or network access.
 * @module dsh-hiss-work/conventions/changelog
 */

/** The change type sections Keep a Changelog allows. */
export const CHANGE_TYPES = ["Added", "Changed", "Deprecated", "Removed", "Fixed", "Security"];

const ALLOWED_TYPES = CHANGE_TYPES.join(", ");
const VERSION_HEADING = /^## \[(Unreleased|\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\](?: - (\d{4}-\d{2}-\d{2}))?( \[YANKED\])?$/u;
const LINK_DEFINITION = /^\[[^\]]+\]:\s*\S/u;
const BULLET = /^-\s+\S/u;
const CONTINUATION = /^\s+\S/u;

/**
 * Whether a YYYY-MM-DD string names a real calendar day.
 * @param {string} value - the date text captured from a heading.
 * @returns {boolean} true when the date exists.
 */
function isRealDate(value) {
	const [year, month, day] = value.split("-").map(Number);
	const date = new Date(0);
	date.setUTCHours(0, 0, 0, 0);
	date.setUTCFullYear(year, month - 1, day);
	return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Split a SemVer string into its numeric core and optional prerelease text.
 * @param {string} version - version without build metadata.
 * @returns {{ core: number[], prerelease: string | undefined }} parsed parts.
 */
function semverParts(version) {
	const dash = version.indexOf("-");
	const core = dash === -1 ? version : version.slice(0, dash);
	const prerelease = dash === -1 ? undefined : version.slice(dash + 1);
	return { core: core.split(".").map(Number), prerelease };
}

/**
 * Compare two prerelease identifier lists per SemVer 2.0.0 precedence.
 * @param {string[]} left - identifiers of the left version.
 * @param {string[]} right - identifiers of the right version.
 * @returns {number} negative, zero, or positive.
 */
function comparePrerelease(left, right) {
	const length = Math.max(left.length, right.length);
	for (let index = 0; index < length; index++) {
		const a = left[index];
		const b = right[index];
		if (a === undefined) return -1;
		if (b === undefined) return 1;
		const numericA = /^\d+$/u.test(a);
		const numericB = /^\d+$/u.test(b);
		if (numericA && numericB) {
			const difference = Number(a) - Number(b);
			if (difference !== 0) return difference;
		} else if (numericA !== numericB) {
			return numericA ? -1 : 1;
		} else if (a !== b) {
			return a < b ? -1 : 1;
		}
	}
	return 0;
}

/**
 * Compare two SemVer versions: positive when the left is newer.
 * @param {string} left - left version.
 * @param {string} right - right version.
 * @returns {number} negative, zero, or positive.
 */
function compareSemver(left, right) {
	const a = semverParts(left);
	const b = semverParts(right);
	for (let index = 0; index < 3; index++) {
		if (a.core[index] !== b.core[index]) return a.core[index] - b.core[index];
	}
	if (a.prerelease === undefined && b.prerelease === undefined) return 0;
	if (a.prerelease === undefined) return 1;
	if (b.prerelease === undefined) return -1;
	return comparePrerelease(a.prerelease.split("."), b.prerelease.split("."));
}

/**
 * Validate one changelog document.
 * @param {string} text - the raw changelog contents.
 * @returns {{ ok: boolean, errors: Array<{ line: number, rule: string, message: string }> }} the validation result.
 */
export function validateChangelog(text) {
	const lines = String(text ?? "").split(/\r?\n/u);
	const errors = [];
	const pushError = (line, rule, message) => errors.push({ line, rule, message });
	const firstContent = lines.findIndex((line) => line.trim() !== "");
	if (firstContent === -1) {
		return { ok: false, errors: [{ line: 1, rule: "title", message: 'changelog must start with "# Changelog"' }] };
	}
	if (lines[firstContent].trim() !== "# Changelog") {
		pushError(firstContent + 1, "title", 'first non-empty line must be "# Changelog"');
	}

	let version = null;
	const seenVersions = new Set();
	let previousReleased = null;
	let linksStarted = false;

	const finishSection = () => {
		if (version?.section === null || version?.section === undefined) return;
		if (version.section.valid && !version.section.hasBullet) {
			pushError(version.section.line, "empty-section", `section "${version.section.type}" must contain at least one bullet line "- <text>"`);
		}
		version.section = null;
	};

	const finishVersion = () => {
		if (version === null) return;
		finishSection();
		if (version.released && !version.hasSection) {
			pushError(version.line, "empty-version", `released version ${version.name} must contain at least one change type section (${ALLOWED_TYPES})`);
		}
		version = null;
	};

	for (let index = 0; index < lines.length; index++) {
		const raw = lines[index];
		const line = index + 1;
		const trimmed = raw.trim();
		if (trimmed === "") continue;

		if (linksStarted) {
			if (!LINK_DEFINITION.test(trimmed)) {
				pushError(line, "link-order", "link reference definitions must be the last content in the changelog; nothing may follow them");
			}
			continue;
		}

		if (LINK_DEFINITION.test(trimmed)) {
			finishVersion();
			linksStarted = true;
			continue;
		}

		if (raw.startsWith("## ")) {
			finishVersion();
			const match = VERSION_HEADING.exec(raw);
			if (match === null) {
				pushError(line, "version-heading", `invalid version heading "${trimmed}"; expected "## [Unreleased]" or "## [<semver>] - <YYYY-MM-DD>" with optional " [YANKED]"`);
				continue;
			}
			const [, name, date, yanked] = match;
			if (name === "Unreleased") {
				if (date !== undefined || yanked !== undefined) {
					pushError(line, "unreleased", '"Unreleased" takes no date and no "[YANKED]"');
				}
				if (previousReleased !== null) {
					pushError(line, "unreleased", `"Unreleased" must come before released versions (found after ${previousReleased.version})`);
				}
				if (seenVersions.has(name)) {
					pushError(line, "duplicate-version", 'duplicate version "Unreleased"');
				}
				seenVersions.add(name);
				version = { name, line, released: false, hasSection: false, seenTypes: new Set(), section: null };
				continue;
			}
			if (date === undefined) {
				pushError(line, "version-date", `released version ${name} requires a date ("## [${name}] - YYYY-MM-DD")`);
			} else if (!isRealDate(date)) {
				pushError(line, "version-date", `version ${name} has an invalid calendar date "${date}"`);
			}
			if (seenVersions.has(name)) {
				pushError(line, "duplicate-version", `duplicate version "${name}"`);
			} else {
				seenVersions.add(name);
				if (previousReleased !== null && compareSemver(name, previousReleased.version) > 0) {
					pushError(line, "version-order", `versions must be newest first: ${name} must appear before ${previousReleased.version}`);
				}
				previousReleased = { version: name };
			}
			version = { name, line, released: true, hasSection: false, seenTypes: new Set(), section: null };
			continue;
		}

		if (raw.startsWith("### ")) {
			if (version === null) {
				pushError(line, "section-before-version", `"${trimmed}" appears before any version heading`);
				continue;
			}
			finishSection();
			const type = raw.slice(4).trimEnd();
			const valid = CHANGE_TYPES.includes(type);
			if (!valid) {
				pushError(line, "section-type", `unknown change type "${type}"; allowed change types: ${ALLOWED_TYPES}`);
			} else if (version.seenTypes.has(type)) {
				pushError(line, "duplicate-section", `duplicate "${type}" section in version ${version.name}`);
			}
			version.seenTypes.add(type);
			version.hasSection = true;
			version.section = { type, line, hasBullet: false, valid };
			continue;
		}

		if (version === null) continue;

		if (version.section !== null) {
			const section = version.section;
			if (BULLET.test(raw)) {
				section.hasBullet = true;
			} else if (CONTINUATION.test(raw)) {
				if (!section.hasBullet) {
					pushError(line, "section-content", `indented text in "${section.type}" must continue a "- <text>" bullet line`);
				}
			} else {
				pushError(line, "section-content", `unexpected content in "${section.type}" section; use "- <text>" bullet lines (indented continuation lines are allowed)`);
			}
			continue;
		}

		pushError(line, "unexpected-content", `unexpected content in version ${version.name}; put entries under a change type section (${ALLOWED_TYPES})`);
	}

	finishVersion();
	return { ok: errors.length === 0, errors };
}
