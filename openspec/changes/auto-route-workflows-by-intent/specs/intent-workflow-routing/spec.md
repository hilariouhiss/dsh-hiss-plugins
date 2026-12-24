# Spec Delta

## Purpose

Let the agent recognize a built-in workflow available in the session from a natural-language request and use it directly without requiring the user to type a slash command, while explicit commands and non-matching conversation keep their normal behavior.

## ADDED Requirements

### Requirement: Built-in command workflows are model-discoverable

While extend is active and the skills service is available, the `/fix`, `/feat`, `/review`, and `/init` procedures SHALL be registered as the model-invocable runtime skills `hiss-fix`, `hiss-feat`, `hiss-review`, and `hiss-init` that are not user-invocable skill commands, and `simplify` SHALL be both model-invocable and user-invocable. Each description SHALL name the natural-language intents it serves and that it may be used without the slash command.

#### Scenario: Model catalog lists the workflow skills

- **WHEN** extend is active on a host with the skills service
- **THEN** the model-invocable catalog contains `hiss-fix`, `hiss-feat`, `hiss-review`, `hiss-init`, and `simplify` with intent-oriented descriptions, while `/fix`, `/feat`, `/review`, and `/init` remain registered host commands and `/simplify` remains user-invocable

#### Scenario: Missing optional services degrade cleanly

- **WHEN** the host has no skills service
- **THEN** no automatic workflow skills are registered and all existing host commands keep working

#### Scenario: Disabling extend removes automatic workflows

- **WHEN** extend is disabled or unloaded
- **THEN** its model-invocable workflow skills are removed without changing workflow, OpenSpec, or ponytail skills

### Requirement: Clear natural-language intent selects the matching workflow

Before acting on a natural-language request, the agent SHALL compare the request's main intent with available model-invocable workflow skill descriptions and, when one clearly matches, load that skill with the `skill` tool and follow it directly without asking the user to type a slash command. Explicit slash-command invocations SHALL remain available and SHALL produce the same workflow procedure as the corresponding automatic skill.

#### Scenario: A natural-language bug report uses the fix workflow

- **WHEN** the user asks to fix a failure or regression in plain language without typing `/fix`
- **THEN** the agent loads the `hiss-fix` skill and follows its locate-root-cause, explore-solutions, choose-solution, implement-and-verify stages

#### Scenario: Natural-language feature, review, cleanup, and init requests route to their workflows

- **WHEN** the user asks in plain language to add or change a feature, review a change, simplify scoped work, or generate or update AGENTS.md
- **THEN** the agent loads the matching `hiss-feat`, `hiss-review`, `simplify`, or `hiss-init` skill respectively and follows its staged procedure

#### Scenario: Manual commands keep the same procedures

- **WHEN** the user invokes `/fix`, `/feat`, `/review`, `/init`, or `/simplify` explicitly
- **THEN** the existing command or user-invocable skill path still runs and supplies the same staged workflow and safeguards as the automatic skill

### Requirement: Automatic selection preserves workflow ownership and purpose boundaries

Automatically selected workflows SHALL keep the existing purpose safeguards: `hiss-review` remains read-only, `hiss-init` changes only `AGENTS.md`, and `simplify` preserves behavior, contracts, and coverage. When the unified workflow is active, automatic fix and feature runs SHALL still triage complexity first: Direct and Focused work stays in conversation, while a Full change uses OpenSpec as the sole planning-artifact owner and follows its confirmation or new-request apply boundary.

#### Scenario: Workflow is active for an automatic fix or feature

- **WHEN** the unified workflow is active and natural-language intent loads `hiss-fix` or `hiss-feat`
- **THEN** the agent classifies Direct, Focused, or Full first; Direct and Focused proceed without a durable plan, and Full uses OpenSpec artifacts and pauses at the OpenSpec apply boundary where required

#### Scenario: Workflow is inactive for an automatic fix or feature

- **WHEN** the workflow row is inactive and natural-language intent loads `hiss-fix` or `hiss-feat`
- **THEN** the skill's standalone staged procedure still works without requiring OpenSpec artifacts

#### Scenario: Automatic review, simplify, and init keep their limits

- **WHEN** natural-language intent loads `hiss-review`, `simplify`, or `hiss-init`
- **THEN** review remains read-only, simplify preserves behavior and coverage and keeps its targeted-ask rule, and init writes only `AGENTS.md`

### Requirement: Routing is not forced and explicit controls stay explicit

The intent-routing policy SHALL NOT force a workflow when the user asks an ordinary question, requests an explanation, mentions a workflow topic incidentally, or gives a request with no clearly matching skill. Explicit user commands and direct instructions SHALL keep priority over automatic selection. The deterministic `/workflow` controls and migration command and the `/ponytail` level switch SHALL NOT be auto-invoked as task workflows.

#### Scenario: Ordinary question triggers no workflow

- **WHEN** the user asks a general question or asks for an explanation without requesting an action that matches a workflow
- **THEN** the agent answers normally and does not load or enforce `hiss-fix`, `hiss-feat`, `hiss-review`, `simplify`, or `hiss-init`

#### Scenario: Explicit instruction or control keeps priority

- **WHEN** the user says to only explain and not change files, or explicitly uses a `/workflow` or `/ponytail` control
- **THEN** the explicit instruction or deterministic control wins and automatic workflow routing does not override it

### Requirement: Always-on policy and descriptions communicate routing

The always-on unified workflow policy SHALL tell the agent that workflows can start from natural-language intent, to check available model-invocable workflow skills and load a clear match with the `skill` tool without asking for a slash command, and not to force a workflow on non-matching requests. Model-invocable workflow skill descriptions SHALL carry the trigger intent and automatic-use guidance so DSH's native skill catalog can select them even when the workflow row is inactive.

#### Scenario: Policy states the routing contract

- **WHEN** the unified workflow is active and its adoption text is assembled
- **THEN** the text states natural-language intent routing, loading clear matches through the skill tool, explicit-command priority, and the no-forced-workflow boundary

#### Scenario: Skill descriptions carry trigger intent without workflow policy

- **WHEN** extend is active while the workflow row is inactive
- **THEN** the `hiss-fix`, `hiss-feat`, `hiss-review`, `hiss-init`, and `simplify` skill descriptions still name their natural-language triggers and automatic use so the native catalog can match a request
