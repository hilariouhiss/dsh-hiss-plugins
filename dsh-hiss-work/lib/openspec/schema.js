/**
 * Built-in spec-driven artifact graph, first-party templates and instruction text.
 * The graph is fixed: proposal -> specs and design -> tasks; apply needs tasks.
 * @module dsh-hiss-work/openspec/schema
 */
import { SCHEMA_NAME } from "./yaml.js";

const PROPOSAL_TEMPLATE = [
	"# Proposal",
	"",
	"## Why",
	"",
	"<!-- Explain the problem or opportunity this change addresses. -->",
	"",
	"## What Changes",
	"",
	"<!-- Describe what will change. Mark breaking changes with **BREAKING**. -->",
	"",
	"## Capabilities",
	"",
	"### New Capabilities",
	"",
	"- `<capability-path>`: <what this capability covers>",
	"",
	"### Modified Capabilities",
	"",
	"- `<existing-capability-path>`: <which requirement changes>",
	"",
	"## Impact",
	"",
	"<!-- Affected code, APIs, dependencies and systems. -->",
	"",
].join("\n");

const PROPOSAL_INSTRUCTION = [
	"Create the proposal document that establishes WHY this change is needed.",
	"",
	"Sections:",
	"- **Why**: 1-2 sentences on the problem or opportunity.",
	"- **What Changes**: bullet list of specific changes; mark breaking changes with **BREAKING**.",
	"- **Capabilities**: list which specs change. Name new or modified capabilities by durable system behavior in kebab-case (for example `user-auth`), not by the work in this change. Use `openspec list --specs` and `openspec show <spec> --type spec --no-scenarios --json` to find existing capabilities before naming new ones. Every listed capability needs a delta at `specs/<capability-path>/spec.md`.",
	"- **Impact**: affected code, APIs, dependencies or systems.",
	"",
	"A change with no spec-level behavior change must set `skip_specs: true` in its `.openspec.yaml` instead of inventing requirements. Keep the proposal concise; implementation details belong in design.md.",
].join("\n");

const SPECS_TEMPLATE = [
	"# Spec Delta",
	"",
	"## Purpose",
	"",
	"<!-- New capabilities only: one or two sentences (at least 50 characters) on what the capability is for. Delete this section for an existing capability. -->",
	"",
	"## ADDED Requirements",
	"",
	"### Requirement: <!-- requirement name -->",
	"<!-- normative requirement text using SHALL or MUST -->",
	"",
	"#### Scenario: <!-- scenario name -->",
	"- **WHEN** <!-- trigger -->",
	"- **THEN** <!-- outcome -->",
	"",
].join("\n");

const SPECS_INSTRUCTION = [
	"Create one delta spec per capability listed in the proposal at `specs/<capability-path>/spec.md`.",
	"",
	"Delta sections use exactly these headers:",
	"- `## Purpose`: required for a new capability only; one or two sentences (at least 50 characters) on what the capability is for. Delete it for an existing capability.",
	"- `## ADDED Requirements`: new requirements.",
	"- `## MODIFIED Requirements`: complete replacement requirement blocks; copy the entire existing requirement including every scenario.",
	"- `## REMOVED Requirements`: requirements to remove.",
	"- `## RENAMED Requirements`: name-only changes written as `- FROM: ### Requirement: <old>` and `- TO: ### Requirement: <new>` pairs.",
	"",
	"Format every requirement as `### Requirement: <name>` with normative text using SHALL or MUST (keep the description at 500 characters or fewer), followed by at least one `#### Scenario: <name>` with a `- **WHEN**` (or GIVEN) trigger and a `- **THEN**` outcome. Check existing capabilities first with `openspec list --specs`; use the exact existing path under `openspec/specs/` for a modified capability. Validate with `openspec validate <change-name>`.",
].join("\n");

const DESIGN_TEMPLATE = [
	"# Design",
	"",
	"## Context",
	"",
	"<!-- Current state and constraints. See proposal.md for motivation. -->",
	"",
	"## Goals / Non-Goals",
	"",
	"**Goals:**",
	"<!-- What this design achieves -->",
	"",
	"**Non-Goals:**",
	"<!-- What is explicitly out of scope -->",
	"",
	"## Decisions",
	"",
	"<!-- Key technical choices with rationale and alternatives considered -->",
	"",
	"## Risks / Trade-offs",
	"",
	"<!-- Known risks and mitigations -->",
	"",
	"## Migration Plan",
	"",
	"<!-- Steps to deploy and roll back, if applicable -->",
	"",
].join("\n");

const DESIGN_INSTRUCTION = [
	"Create the design document that explains HOW to implement the change.",
	"",
	"Create only if the change is cross-cutting, introduces a new dependency or data model, has security, performance or migration complexity, or benefits from resolving technical ambiguity before coding. If none of these apply, skip design.md.",
	"",
	"Sections: **Context** (current state and constraints; point to proposal.md for motivation), **Goals / Non-Goals**, **Decisions** (key choices with rationale and alternatives considered), **Risks / Trade-offs**, **Migration Plan** if applicable, and **Open Questions** only for genuinely deferrable unknowns. Focus on architecture and approach rather than line-by-line implementation.",
].join("\n");

const TASKS_TEMPLATE = [
	"# Tasks",
	"",
	"## 1. <!-- Task group name -->",
	"",
	"- [ ] 1.1 <!-- Task description and how to verify it -->",
	"- [ ] 1.2 <!-- Task description and how to verify it -->",
	"",
	"## 2. <!-- Task group name -->",
	"",
	"- [ ] 2.1 <!-- Task description and how to verify it -->",
	"- [ ] 2.2 <!-- Task description and how to verify it -->",
	"",
].join("\n");

const TASKS_INSTRUCTION = [
	"Create the task checklist that breaks the implementation work into small, ordered steps.",
	"",
	"Group related tracked tasks under numbered `##` headings. Every tracked task uses the checkbox form `- [ ] X.Y <description>` and states how to verify completion (a test, command, observable behavior or delivered artifact). Put each group's tests and documentation inside that group rather than collecting them at the end. Keep archive or other work that cannot finish before archiving as plain bullets under `## Workflow follow-up` at the end. Mark tasks `- [x]` as you complete them.",
].join("\n");

export const APPLY_REQUIRES = ["tasks"];
export const APPLY_INSTRUCTION = "Read the change artifacts, work through the pending tasks in order, and mark each completed task `- [x]` in tasks.md as you go. Pause and report blockers or questions instead of guessing.";

export const CREATE_INSTRUCTION = [
	"Start a new change from the project root with `openspec new change <name>`, which creates `openspec/changes/<name>/.openspec.yaml` and no artifact files.",
	"",
	"Then write the planning artifacts in dependency order using `openspec instructions <artifact> --change <name> --json`: proposal, then specs and design, then tasks. Each answer carries the output path, template, instruction, project context and rules. Run `openspec status --change <name> --json` after each artifact and `openspec validate <name>` before implementation.",
].join("\n");

export const ARCHIVE_INSTRUCTION = [
	"Archive the completed change with `openspec archive <name> --json`. Before archiving, verify every tracked task in tasks.md is checked `- [x]`, the implementation matches the specs, and `openspec validate <name>` passes.",
	"",
	"Archive merges the change's delta specs into `openspec/specs/` and moves the change to `openspec/changes/archive/<YYYY-MM-DD>-<name>/`. Review the merged main specs and validation afterwards.",
].join("\n");

/** The built-in schema artifact definitions in build order. */
export const ARTIFACTS = [
	{
		id: "proposal",
		outputPath: "proposal.md",
		description: "Initial proposal document outlining the change",
		requires: [],
		instruction: PROPOSAL_INSTRUCTION,
		template: PROPOSAL_TEMPLATE,
	},
	{
		id: "specs",
		outputPath: "specs/**/*.md",
		description: "Detailed specifications for the change",
		requires: ["proposal"],
		instruction: SPECS_INSTRUCTION,
		template: SPECS_TEMPLATE,
	},
	{
		id: "design",
		outputPath: "design.md",
		description: "Technical design document with implementation details",
		requires: ["proposal"],
		instruction: DESIGN_INSTRUCTION,
		template: DESIGN_TEMPLATE,
	},
	{
		id: "tasks",
		outputPath: "tasks.md",
		description: "Implementation checklist with trackable tasks",
		requires: ["specs", "design"],
		instruction: TASKS_INSTRUCTION,
		template: TASKS_TEMPLATE,
	},
];

export { SCHEMA_NAME };

/**
 * Look up one artifact definition by id.
 * @param {string} id artifact id.
 * @returns {object | undefined} the definition.
 */
export function artifactById(id) {
	return ARTIFACTS.find((artifact) => artifact.id === id);
}
