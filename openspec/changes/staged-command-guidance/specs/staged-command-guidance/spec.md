# Spec Delta

## Purpose

Guide the model-facing slash commands through ordered stages, choosing solutions autonomously when evidence is sufficient and asking the user only when a decision requires their input.

## ADDED Requirements

### Requirement: Model-facing commands execute ordered stages

The `/fix`, `/feat`, `/review`, `/init`, and `/simplify` instructions SHALL present an ordered sequence of stages and SHALL direct the agent to advance through them in one invocation without a routine confirmation pause. They SHALL preserve each command's purpose-specific boundaries and SHALL ask and stop only when required information is missing or a decision needs the user.

#### Scenario: Fix and feature progress through stages

- **WHEN** `/fix` or `/feat` receives a clear request and the work is Direct or Focused
- **THEN** the instruction requires investigation, solution exploration, a choice, implementation, and verification in order, without asking for confirmation before routine implementation

#### Scenario: Purpose-specific commands progress through stages

- **WHEN** `/review`, `/init`, or `/simplify` is invoked
- **THEN** the instruction presents its ordered stages: scope, analysis, and report for review; locate, gather, write, and verify for init; scope, candidate changes, apply, verify, and report for simplify, without a routine confirmation pause

#### Scenario: Linked and standalone prompts share the staged contract

- **WHEN** `/fix` or `/feat` runs with the workflow link active or inactive
- **THEN** both injected instructions require staged progression and ask-only-when-needed choices; only the linked prompt adds complexity triage, OpenSpec ownership, and bundled CLI guidance

### Requirement: Choice follows evidence and asks only when needed

At the choice stage, `/fix` and `/feat` SHALL identify candidate solutions, SHALL choose the smallest sufficient solution supported by evidence, and SHALL proceed without consulting the user when the decision is clear and the change is local and reversible. They SHALL ask one specific question and pause only when ambiguity, conflicting requirements, user-dependent trade-offs, missing authorization, or material risk requires the user's input.

#### Scenario: Evidence resolves the choice

- **WHEN** evidence supports one smallest sufficient solution and the scope is clear
- **THEN** the agent records why it chose that solution and proceeds to implementation without asking the user

#### Scenario: The choice needs the user

- **WHEN** viable options differ by user preference, requirements are ambiguous, authorization is missing, or the change carries material risk
- **THEN** the agent asks one concrete question, does not implement until it is answered, and still explores the options before asking

#### Scenario: Solutions are compared

- **WHEN** `/fix` or `/feat` reaches solution exploration after investigation
- **THEN** it considers the smallest direct approach and every meaningful alternative, including trade-offs, risks, and how the choice would be verified, or states why no alternative is credible

### Requirement: Fix and feature flows complete end to end

`/fix` SHALL trace the root cause with evidence, choose a solution, implement the smallest fix for that cause, run relevant checks, and report the root cause, choice, rejected alternatives, and remaining risks. `/feat` SHALL ground the design in the current code, choose the smallest sufficient design, implement it test-first, run relevant checks, and report the design choice, changes, and remaining risks. Neither command SHALL claim verification that did not run.

#### Scenario: Clear fix completes without an approval turn

- **WHEN** `/fix` receives a clear symptom and the work is Direct or Focused
- **THEN** the agent reproduces or evidences the root cause, explores and selects a fix, implements it, runs relevant checks, and reports the result without waiting for explicit confirmation

#### Scenario: Clear feature completes without an approval turn

- **WHEN** `/feat` receives a clear feature request and the work is Direct or Focused
- **THEN** the agent explores and selects a design, implements it test-first, runs relevant checks, and reports the result without waiting for explicit confirmation

#### Scenario: Missing subject asks before work

- **WHEN** `/fix` has no clear symptom, `/feat` has no clear feature, or the request cannot be identified from the conversation
- **THEN** the agent asks for the missing specifics and waits before investigating or implementing

### Requirement: Full changes keep OpenSpec ownership

When the active workflow link classifies `/fix` or `/feat` as a Full change, OpenSpec SHALL remain the sole writer of proposal, specification, design, and task artifacts. The agent SHALL follow OpenSpec's planning and apply boundary, including its confirmation or new-request boundary when required, and SHALL NOT create a second plan. Direct and Focused work SHALL create no durable plan or specification.

#### Scenario: Linked Full change pauses at the OpenSpec boundary

- **WHEN** the linked workflow classifies `/fix` or `/feat` as a Full change
- **THEN** the prompt uses OpenSpec artifacts as the planning stages and pauses where OpenSpec requires confirmation or a new request before applying, without writing `docs/superpowers` or a second plan

#### Scenario: Linked Direct or Focused change proceeds

- **WHEN** the linked workflow classifies `/fix` or `/feat` as Direct or Focused
- **THEN** the prompt keeps the plan and verification in conversation with no durable artifact and no routine confirmation gate

### Requirement: Command copy and documentation match staged behavior

Registered command descriptions and immediate acknowledgments SHALL describe the staged end-to-end flow and SHALL NOT promise diagnosis-only or planning-only turns or a mandatory confirmation before routine `/fix` or `/feat` implementation. Package documentation SHALL describe the staged commands and SHALL keep the read-only, single-file, behavior-preserving, OpenSpec-owned, and migration-safety boundaries accurate.

#### Scenario: Command acknowledgment matches behavior

- **WHEN** the user invokes `/fix` or `/feat`
- **THEN** the registered description and acknowledgment describe investigating or understanding, choosing, implementing, and verifying rather than reporting and waiting for confirmation

#### Scenario: Documentation keeps boundaries accurate

- **WHEN** a reader checks the package README for `/fix`, `/feat`, `/review`, `/init`, `/simplify`, `/openspec`, or `/workflow migrate`
- **THEN** the documented stages and boundaries match the prompts, including the OpenSpec boundary for Full changes and the unchanged review, init, simplify, and migration constraints
