# Spec Delta

## Purpose

Provide an explicit `/simplify` command that tightens scoped prose and terminology and simplifies code and tests while preserving meaning, behavior, and useful coverage.

## ADDED Requirements

### Requirement: Explicit user-only invocation under extend

The bundle SHALL expose the simplify capability as the user-invocable `/simplify` command while the extend feature is enabled, SHALL NOT auto-invoke it as a model skill, and SHALL remove it when extend is disabled without affecting the other extend commands.

#### Scenario: Discover and run simplify

- **WHEN** extend is enabled and the user invokes `/simplify` or `/simplify <target or focus>`
- **THEN** the user can discover the command and DSH injects the simplify instructions for that turn

#### Scenario: Extend is disabled or lacks the skills service

- **WHEN** extend is disabled or its host has no skills service
- **THEN** `/simplify` is unavailable and the other extend commands keep their registrations and behavior

#### Scenario: Workflow is off

- **WHEN** workflow is disabled while extend is enabled
- **THEN** `/simplify` remains available and does not depend on a workflow link

### Requirement: Scoped target selection

The simplify instructions SHALL treat text after the command as the target or focus, SHALL default without arguments to the current task's changes and directly related files, and SHALL ask instead of guessing when the scope is unclear.

#### Scenario: Explicit target or focus

- **WHEN** the user supplies a path, diff, document, or cleanup focus
- **THEN** the agent limits the pass to that target and focus, including directly required references and checks

#### Scenario: No argument

- **WHEN** the user invokes `/simplify` without arguments during a task
- **THEN** the agent works on that task's changes and directly related files, not an unprompted repository-wide cleanup

#### Scenario: Unclear scope

- **WHEN** no actionable task or target can be identified
- **THEN** the agent asks one specific question and waits rather than modifying files

### Requirement: Wording and terminology preserve meaning

The simplify instructions SHALL tighten Chinese or English prose in scope and unify project terminology without changing the artifact's language, facts, required detail, technical literals, or external contracts.

#### Scenario: Tighten prose

- **WHEN** documentation, comments, prompts, or user-facing text contains repetition, filler, or unnecessarily indirect wording
- **THEN** the agent makes the text direct and concise while preserving its language, commands, paths, and required facts

#### Scenario: Unify terms

- **WHEN** multiple names describe one project concept within scope
- **THEN** the agent uses the project's established term consistently and does not rename public identifiers, protocol fields, persisted values, or stable error codes without explicit direction

#### Scenario: Ambiguous term choice

- **WHEN** the established term or the allowed scope of a rename is unclear
- **THEN** the agent reports the conflict and proposed choice instead of silently defining a new vocabulary

### Requirement: Code and test simplification preserve behavior and coverage

The simplify instructions SHALL remove unnecessary complexity from code and tests while preserving supported behavior, error semantics, trust-boundary validation, security, accessibility, performance constraints, distinct regression coverage, and assertion strength.

#### Scenario: Simplify code

- **WHEN** scoped code contains redundant state, dead paths, duplicated logic, avoidable nesting, or wrappers with no remaining purpose
- **THEN** the agent reuses existing mechanisms and applies the smallest clearer change without adding dependencies or altering supported behavior

#### Scenario: Simplify tests

- **WHEN** scoped tests contain repeated setup, names, assertions, or cases that appear redundant
- **THEN** the agent removes or merges only demonstrated duplication, keeps distinct regression and boundary cases, and confirms remaining tests still catch the protected failure

#### Scenario: Behavior change discovered

- **WHEN** simplification would require changing a public contract, supported behavior, or expected test outcome
- **THEN** the agent stops that change and reports the issue instead of forcing it through

### Requirement: Verification and honest reporting

The simplify instructions SHALL require a relevant check baseline, verification after edits, and a concise report that separates material edits, test changes, verified results, and unverified or unresolved items.

#### Scenario: Completed cleanup

- **WHEN** the agent finishes simplifying the scoped artifacts
- **THEN** it reruns relevant checks and reports what changed, which terms were unified, whether tests were modified or only run, and anything not verified

#### Scenario: Preexisting failure or out-of-scope discovery

- **WHEN** a relevant check already fails or the agent finds a separate defect
- **THEN** the agent reports it accurately without claiming a green baseline or hiding the behavior change inside cleanup
