# Spec Delta

## Purpose

Define how the unified workflow conditionally uses CodeGraph investigation and Ponytail minimal-change guidance without duplicating planning ownership, controls, or persisted state.

## ADDED Requirements

### Requirement: CodeGraph is an optional workflow investigation aid

The active workflow SHALL direct the model to use an available, usable CodeGraph index for locating code, tracing flows, and checking impact when it helps the task, while allowing normal project inspection as fallback. It MUST NOT block on CodeGraph, initialize it, or install it. A clear local Direct edit MUST NOT be forced through a graph query.

#### Scenario: Usable CodeGraph index

- **WHEN** workflow is active and CodeGraph tools with a usable project index are available
- **THEN** workflow guidance tells the model to use graph investigation where it helps locate code, trace flows, or assess impact

#### Scenario: No usable CodeGraph

- **WHEN** CodeGraph is unavailable, unindexed, or stale for the files being examined
- **THEN** guidance allows normal inspection to continue, requires current source to be reread when stale, and forbids workflow-triggered initialization or installation

#### Scenario: Obvious Direct edit

- **WHEN** the task is a clear local Direct edit with an obvious target
- **THEN** guidance does not require a CodeGraph query before editing

#### Scenario: Investigation raises complexity

- **WHEN** CodeGraph or another investigation reveals a trigger for a heavier workflow path
- **THEN** guidance escalates the path and reuses the finished investigation

### Requirement: Ponytail is a conditional minimal-change method

When Ponytail guidance is active, the unified workflow SHALL treat its current level as the minimal-change method for all three workflow paths. It SHALL retain its own smallest-sufficient-change rule when Ponytail is off, disabled, or unavailable. Ponytail MUST NOT set triage depth, own planning artifacts, bypass confirmation, or remove validation, tests, security, or accessibility needed for a complete change.

#### Scenario: Active Ponytail guidance

- **WHEN** workflow and Ponytail guidance are both active
- **THEN** workflow guidance directs the model to apply the current Ponytail level as a method within the chosen workflow path

#### Scenario: Ponytail is off or absent

- **WHEN** Ponytail is off, its feature row is disabled, or its guidance is unavailable
- **THEN** workflow guidance still requires a smallest sufficient change without implying that Ponytail is active

#### Scenario: Full change keeps planning ownership and safeguards

- **WHEN** a Full change could use fewer files or a shorter diff
- **THEN** OpenSpec still owns proposal, specification, design, and task artifacts, and required engineering checks are not dropped for brevity

### Requirement: Workflow entry points share the method policy

The workflow's always-on adoption prompt and its detailed workflow skill SHALL both describe optional CodeGraph investigation and conditional Ponytail minimal-change guidance. Workflow command entry points SHALL inherit that shared policy rather than carry a second copy.

#### Scenario: Prompt and detailed workflow agree

- **WHEN** a session with the workflow active assembles its prompt and loads the workflow skill
- **THEN** both describe CodeGraph as optional investigation and Ponytail as conditional minimal-change guidance

#### Scenario: Workflow command inherits the policy

- **WHEN** `/openspec`, linked `/feat`, or linked `/fix` uses an active workflow
- **THEN** the same method policy applies through the workflow prompt without creating another planning or method process

### Requirement: Method integration preserves feature boundaries

Integrating these methods SHALL NOT merge feature rows, switches, commands, or stored state. The workflow MUST NOT enable Ponytail, change its level, or trigger CodeGraph initialization. Existing Ponytail and CodeGraph behavior SHALL remain available when the workflow is inactive.

#### Scenario: Workflow is inactive

- **WHEN** the workflow row is disabled
- **THEN** Ponytail keeps its own hint and level command, and CodeGraph keeps its carrier-owned opt-in initialization behavior

#### Scenario: Existing controls remain authoritative

- **WHEN** the integrated workflow is active
- **THEN** `/workflow`, `/ponytail lite|full|ultra|off`, and the automatic CodeGraph initialization setting remain the controls, with no new command, feature switch, or settings file
