/**
 * Deterministic structural validation for changes, deltas and main specs.
 * @module dsh-hiss-work/openspec/validate
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { OpenspecError, usageError } from "./errors.js";
import { SCENARIO_HEADER, discoverSpecFiles, parseDelta, parseSpec, stripComments, toLines } from "./markdown.js";
import { paths, rootOutput } from "./root.js";
import { loadChangeMeta } from "./yaml.js";

const SDD_REQUIREMENT_HEADER = /^###\s+Requirement:\s*(.*?)\s*$/iu;
const MIN_PURPOSE_LENGTH = 50;
const MAX_REQUIREMENT_DESCRIPTION = 500;

function displayPath(root, file) {
	return relative(root.path, file).split(sep).join("/");
}

function issue(level, code, message, extra = {}) {
	return { level, code, message, ...extra };
}

function validateRequirementBlock(block, context) {
	const { displayPath: file, strict, issues } = context;
	const requirement = block.name || "(unnamed)";
	const base = { path: file, requirement };
	if (!block.name || block.name.includes("<!--")) {
		issues.push(
			issue(
				"ERROR",
				"requirement_missing_heading",
				`${file}: line ${context.startLine ?? 1}: requirement heading must be "### Requirement: <name>".`,
				{ ...base, requirement: requirement },
			),
		);
		return;
	}
	if (!/\b(SHALL|MUST)\b/u.test(block.text)) {
		issues.push(
			issue(
				"ERROR",
				"requirement_missing_normative_wording",
				`${file}: requirement "${requirement}" must use normative wording (SHALL or MUST).`,
				base,
			),
		);
	}
	if (strict && block.text.length > MAX_REQUIREMENT_DESCRIPTION) {
		issues.push(
			issue(
				"ERROR",
				"requirement_description_too_long",
				`${file}: requirement "${requirement}" description is ${block.text.length} characters; at most ${MAX_REQUIREMENT_DESCRIPTION} allowed under --strict.`,
				base,
			),
		);
	}
	const rawLines = toLines(block.raw);
	for (let index = 1; index < rawLines.length; index++) {
		const line = rawLines[index];
		if (/^####\s+/u.test(line) && !SCENARIO_HEADER.test(line)) {
			issues.push(
				issue(
					"ERROR",
					"scenario_bad_heading",
					`${file}: requirement "${requirement}": scenario heading must be "#### Scenario: <name>" (line ${(context.startLine ?? 1) + index}).`,
					base,
				),
			);
		}
	}
	if (!block.scenarios || block.scenarios.length === 0) {
		issues.push(
			issue(
				"ERROR",
				"requirement_missing_scenario",
				`${file}: requirement "${requirement}" must have at least one scenario.`,
				base,
			),
		);
		return;
	}
	for (const scenario of block.scenarios) {
		const scenarioName = scenario.name || "(unnamed)";
		const scenarioBase = { ...base, scenario: scenarioName };
		if (!scenario.name) {
			issues.push(
				issue("ERROR", "scenario_missing_name", `${file}: requirement "${requirement}" has a scenario without a name.`, scenarioBase),
			);
		}
		const body = scenario.rawText;
		const hasTrigger = /\b(WHEN|GIVEN)\b/u.test(body);
		const hasOutcome = /\bTHEN\b/u.test(body);
		if (!hasTrigger) {
			issues.push(
				issue(
					"ERROR",
					"scenario_missing_trigger",
					`${file}: requirement "${requirement}", scenario "${scenarioName}": missing WHEN/GIVEN step (trigger).`,
					scenarioBase,
				),
			);
		}
		if (!hasOutcome) {
			issues.push(
				issue(
					"ERROR",
					"scenario_missing_outcome",
					`${file}: requirement "${requirement}", scenario "${scenarioName}": missing THEN step (outcome).`,
					scenarioBase,
				),
			);
		}
	}
}

function validateSpecDocument(root, file, strict) {
	const issues = [];
	const filePath = displayPath(root, file);
	const source = readFileSync(file, "utf8");
	const spec = parseSpec(source);
	const purposeText = stripComments(spec.purpose);
	if (!purposeText) {
		issues.push(issue("ERROR", "spec_missing_purpose", `${filePath}: spec must state a Purpose.`, { path: filePath }));
	} else if (strict && purposeText.length < MIN_PURPOSE_LENGTH) {
		issues.push(
			issue(
				"ERROR",
				"purpose_too_brief",
				`${filePath}: Purpose is too brief (${purposeText.length} characters; at least ${MIN_PURPOSE_LENGTH} required under --strict).`,
				{ path: filePath },
			),
		);
	}
	if (!spec.hasRequirementsSection) {
		issues.push(issue("ERROR", "spec_missing_requirements", `${filePath}: spec must have a "## Requirements" section.`, { path: filePath }));
	} else if (spec.requirements.length === 0) {
		issues.push(issue("ERROR", "spec_no_requirements", `${filePath}: Spec must have at least one requirement.`, { path: filePath }));
	}
	const section = spec.requirementsSection;
	if (section) {
		for (let index = section.bodyStart; index < section.bodyEnd; index++) {
			const line = spec.lines[index];
			if (/^###\s+/u.test(line) && !SDD_REQUIREMENT_HEADER.test(line)) {
				issues.push(
					issue(
						"ERROR",
						"requirement_missing_heading",
						`${filePath}: line ${index + 1}: requirement heading must be "### Requirement: <name>".`,
						{ path: filePath },
					),
				);
			}
		}
	}
	for (const requirement of spec.requirements) {
		validateRequirementBlock(requirement, { displayPath: filePath, strict, issues, startLine: requirement.startLine });
	}
	return issues;
}

function validateChange(root, name, strict) {
	const issues = [];
	const { changesDir, specsDir } = paths(root);
	const changeDir = join(changesDir, name);
	if (!existsSync(changeDir)) {
		throw new OpenspecError(
			"unknown_change",
			`Change "${name}" does not exist under ${changesDir}.`,
			"Run `openspec list --json` to see active changes.",
		);
	}
	const meta = loadChangeMeta(root.path, name);
	const deltaFiles = discoverSpecFiles(join(changeDir, "specs"));
	if (deltaFiles.length === 0 && !meta.skip_specs) {
		issues.push(
			issue(
				"ERROR",
				"change_no_deltas",
				`openspec/changes/${name}: change has no spec deltas; add specs/<capability>/spec.md or set skip_specs: true in .openspec.yaml.`,
				{ path: `openspec/changes/${name}` },
			),
		);
	}
	const existingCapabilities = new Set(discoverSpecFiles(specsDir).map((entry) => entry.id));
	for (const deltaFile of deltaFiles) {
		const filePath = displayPath(root, deltaFile.file);
		const delta = parseDelta(readFileSync(deltaFile.file, "utf8"));
		for (const unknown of delta.unknownSections) {
			issues.push(
				issue(
					"ERROR",
					"delta_unsupported_section",
					`${filePath}: line ${unknown.line}: unsupported delta section header "## ${unknown.title}". Supported headers: ## Purpose, ## ADDED Requirements, ## MODIFIED Requirements, ## REMOVED Requirements, ## RENAMED Requirements.`,
					{ path: filePath },
				),
			);
		}
		for (const bad of delta.badHeadings) {
			issues.push(
				issue(
					"ERROR",
					"requirement_missing_heading",
					`${filePath}: line ${bad.line}: requirement heading must be "### Requirement: <name>" (found "${bad.heading}").`,
					{ path: filePath, section: bad.section },
				),
			);
		}
		for (const unpaired of delta.unpairedRenames) {
			const missing = unpaired.side === "FROM" ? "TO" : "FROM";
			issues.push(
				issue(
					"ERROR",
					"renamed_unpaired",
					`${filePath}: line ${unpaired.line}: RENAMED entry for "${unpaired.name}" has no matching ${missing}: line. Write each rename as a FROM: line followed by its TO: line.`,
					{ path: filePath, requirement: unpaired.name },
				),
			);
		}
		if (!existingCapabilities.has(deltaFile.id)) {
			const purposeText = stripComments(delta.purpose ?? "");
			if (!purposeText) {
				issues.push(
					issue(
						"ERROR",
						"new_capability_missing_purpose",
						`${filePath}: new capability "${deltaFile.id}" must state a Purpose.`,
						{ path: filePath },
					),
				);
			} else if (strict && purposeText.length < MIN_PURPOSE_LENGTH) {
				issues.push(
					issue(
						"ERROR",
						"purpose_too_brief",
						`${filePath}: Purpose is too brief (${purposeText.length} characters; at least ${MIN_PURPOSE_LENGTH} required under --strict).`,
						{ path: filePath },
					),
				);
			}
		}
		if (!delta.hasOperations) {
			issues.push(
				issue(
					"ERROR",
					"delta_no_operations",
					`${filePath}: delta has no requirement operations (ADDED, MODIFIED, REMOVED or RENAMED).`,
					{ path: filePath },
				),
			);
		}
		for (const block of delta.added) {
			validateRequirementBlock(block, { displayPath: filePath, strict, issues, startLine: block.line });
		}
		for (const block of delta.modified) {
			validateRequirementBlock(block, { displayPath: filePath, strict, issues, startLine: block.line });
		}
	}
	return issues;
}

function resolveValidateTarget(root, item) {
	const { changesDir, specsDir } = paths(root);
	const changeDir = join(changesDir, item);
	const specFile = join(specsDir, ...item.split("/"), "spec.md");
	const isChange = existsSync(changeDir) && statSync(changeDir).isDirectory();
	const isSpec = existsSync(specFile);
	if (isChange && isSpec) {
		throw new OpenspecError("ambiguous_item", `Item "${item}" is both a change and a spec.`, "Validate the change or capability by a distinct name.");
	}
	if (isChange) return { id: item, type: "change" };
	if (isSpec) return { id: item, type: "spec", file: specFile };
	throw new OpenspecError(
		"unknown_item",
		`Unknown item "${item}".`,
		"Run `openspec list --json` for changes or `openspec list --specs --json` for specs.",
	);
}

/**
 * Run validation.
 * @param {{path: string, source: string}} root resolved root.
 * @param {{item?: string, all?: boolean, specs?: boolean, strict?: boolean}} options validation options.
 * @returns {{items: object[], summary: object, version: string, root: object}} machine-readable report.
 */
export function validateCommand(root, options = {}) {
	const { changesDir, specsDir } = paths(root);
	const strict = Boolean(options.strict);
	const targets = [];
	if (options.item) {
		targets.push(resolveValidateTarget(root, options.item));
	} else if (options.all) {
		let changes = [];
		try {
			changes = existsSync(changesDir) ? readdirSync(changesDir, { withFileTypes: true }) : [];
		} catch {
			changes = [];
		}
		for (const entry of changes) {
			if (entry.isDirectory() && entry.name !== "archive" && !entry.name.startsWith(".")) {
				targets.push({ id: entry.name, type: "change" });
			}
		}
		for (const spec of discoverSpecFiles(specsDir)) targets.push({ id: spec.id, type: "spec", file: spec.file });
	} else if (options.specs) {
		for (const spec of discoverSpecFiles(specsDir)) targets.push({ id: spec.id, type: "spec", file: spec.file });
	} else {
		throw usageError("Nothing to validate. Pass an item name, --all or --specs.");
	}
	const items = [];
	for (const target of targets) {
		const started = Date.now();
		let issues;
		if (target.type === "change") issues = validateChange(root, target.id, strict);
		else {
			const file = target.file ?? join(specsDir, ...target.id.split("/"), "spec.md");
			issues = validateSpecDocument(root, file, strict);
		}
		const valid = !issues.some((entry) => entry.level === "ERROR");
		items.push({ id: target.id, type: target.type, valid, issues, durationMs: Date.now() - started });
	}
	const byType = {};
	for (const item of items) {
		const bucket = (byType[item.type] ??= { items: 0, passed: 0, failed: 0 });
		bucket.items++;
		if (item.valid) bucket.passed++;
		else bucket.failed++;
	}
	const passed = items.filter((item) => item.valid).length;
	return {
		items,
		summary: {
			totals: { items: items.length, passed, failed: items.length - passed },
			byType,
		},
		version: "1.0",
		root: rootOutput(root),
	};
}

/** Render the human validation report. */
export function validateText(report) {
	const lines = [];
	for (const item of report.items) {
		lines.push(`${item.valid ? "✓" : "✗"} ${item.type}/${item.id}`);
		for (const entry of item.issues) {
			lines.push(`  ${entry.level === "ERROR" ? "✗" : "⚠"} ${entry.message}`);
		}
	}
	const totals = report.summary.totals;
	lines.push(`Totals: ${totals.passed} passed, ${totals.failed} failed (${totals.items} items)`);
	return lines.join("\n") + "\n";
}
