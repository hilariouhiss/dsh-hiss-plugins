# project-initialization Specification

## Purpose

Lets the user choose how dsh-hiss-plugins initializes missing CodeGraph and OpenSpec project artifacts: automatically in the background, selectively by the model for the current task, or not at all.

## ADDED Requirements

### Requirement: Initialization mode is one persisted setting
The plugin SHALL persist one mode, `initMode`, whose only valid values are `always`, `smart`, and `off`. Missing, corrupt, or unrecognized settings SHALL read as `off`. Writes SHALL persist only `initMode` and SHALL be atomic; an invalid mode or key SHALL be refused without changing the saved value.

#### Scenario: Fresh or corrupt settings
- **WHEN** the settings file is missing, unreadable, corrupt JSON, or lacks a valid mode and legacy switches
- **THEN** reading returns `off`

#### Scenario: Valid mode round-trips
- **WHEN** the user saves `always`, `smart`, or `off`
- **THEN** the next read returns that mode and the settings file contains only `initMode`

#### Scenario: Invalid update is refused
- **WHEN** a settings request supplies an unknown key or a mode other than `always`, `smart`, or `off`
- **THEN** the request fails and the saved mode is unchanged

#### Scenario: Both legacy switches were enabled
- **WHEN** an existing file has `autoInitOpenspec: true` and `autoInitCodegraph: true` and no valid `initMode`
- **THEN** reading returns `always` without rewriting the file

#### Scenario: Other legacy combinations normalize to off
- **WHEN** an existing file has no valid `initMode` and its legacy switches are mixed, both false, or missing
- **THEN** reading returns `off`

#### Scenario: New setting takes precedence
- **WHEN** a file contains a valid `initMode` alongside either legacy switch
- **THEN** reading returns the valid `initMode` and ignores the legacy switches

### Requirement: Settings page exposes one accessible three-state control
The plugin's settings page SHALL replace the two per-tool switches with one initialization control labelled 初始化 in Chinese and Initialization in English. Its three choices SHALL be 总是 / 智能 / 关闭 in Chinese and Always / Smart / Off in English, respectively. It SHALL reflect the saved mode, disable the control while saving, show a failed save as an error, and keep the previously saved mode on failure.

#### Scenario: One control reflects the saved mode
- **WHEN** the settings page loads for a saved `always`, `smart`, or `off` mode
- **THEN** it shows one labeled initialization choice with exactly three options and selects the saved mode, with no separate CodeGraph or OpenSpec initialization switches

#### Scenario: Selecting a mode saves it
- **WHEN** the user changes the control to another mode while the page is open
- **THEN** the selected option is saved as `initMode`, the control is disabled while saving, and the displayed value becomes the saved result

#### Scenario: Failed save keeps the previous mode
- **WHEN** saving a newly selected mode fails
- **THEN** the page shows an error and the control returns to the previously saved mode

### Requirement: Automatic mode initializes missing artifacts in the background
When the mode is `always`, a new session SHALL plan and run the bundled CodeGraph initialization when `.codegraph` is missing, and the bundled OpenSpec initialization when `openspec` is missing and the workflow row is active. Runs SHALL preserve the existing project-root, background, non-blocking, sandbox-policy, read-only skip, cross-process lock, and failure-isolation behavior. `smart` and `off` SHALL NOT start background initialization.

#### Scenario: Automatic mode initializes both tools
- **WHEN** the mode is `always` and a new writable session opens a project missing both artifacts while the workflow row is active
- **THEN** both bundled initializations run in the background in the project root without blocking the session

#### Scenario: Workflow row gates OpenSpec
- **WHEN** the mode is `always`, the workflow row is inactive, and the project misses both artifacts
- **THEN** only CodeGraph is initialized in the background

#### Scenario: Existing artifacts and read-only sessions are skipped
- **WHEN** an artifact already exists or the session is read-only
- **THEN** automatic mode skips the corresponding initialization and the session still opens

#### Scenario: Non-automatic modes never start background initialization
- **WHEN** a new session opens in `smart` or `off` mode
- **THEN** the plugin schedules no background initialization

### Requirement: Smart mode lets the model choose per tool
In `smart` mode the model SHALL receive standing permission to decide separately whether each missing artifact is worth initializing for the current task, and may choose either tool, both, or neither. It SHALL initialize CodeGraph only when structural code exploration benefits from an index, and OpenSpec only when the workflow row is active and the task is a Full change or explicitly requests OpenSpec. Direct and Focused tasks SHALL NOT initialize OpenSpec.

#### Scenario: Full change permits OpenSpec
- **WHEN** the mode is `smart`, the workflow row is active, the project has no `openspec`, and the task is classified as a Full change
- **THEN** the model guidance permits running the bundled OpenSpec initialization directly for that task

#### Scenario: Light tasks skip OpenSpec
- **WHEN** the mode is `smart`, the workflow row is active, and the task is Direct or Focused
- **THEN** the model guidance does not initialize OpenSpec

#### Scenario: CodeGraph is chosen independently
- **WHEN** the mode is `smart`, `.codegraph` is missing, and the task needs structural code exploration without needing OpenSpec
- **THEN** the model guidance permits initializing CodeGraph alone and skipping OpenSpec

#### Scenario: Trivial work skips costly initialization
- **WHEN** the mode is `smart` and a small local task does not need structural exploration or a Full change workflow
- **THEN** the model guidance allows skipping both initializations

#### Scenario: Existing artifacts are not initialized again
- **WHEN** the mode is `smart` and the relevant artifact already exists
- **THEN** the model guidance tells the model not to initialize that tool

### Requirement: Model-initiated initialization respects session boundaries
When the model chooses to initialize in `smart` mode, it SHALL use the bundled command for that tool in the project root through its normal shell tool, without installing a global CLI, downloading another runtime, requiring an extra user confirmation, or bypassing the session sandbox. It SHALL skip initialization in a read-only session, treat a failed run as non-fatal, and continue without repeating that initialization for the same task unless the user asks.

#### Scenario: Direct execution in a writable session
- **WHEN** the model decides initialization is justified in a writable `smart` session
- **THEN** it runs the bundled initialization command without asking for another confirmation and continues the task after success

#### Scenario: Read-only session refuses writes
- **WHEN** the session is read-only in `smart` mode
- **THEN** the model does not initialize and does not try to defeat the sandbox

#### Scenario: Failed initialization does not block the task
- **WHEN** a model-run initialization exits nonzero, times out, or is aborted
- **THEN** the model reports the failure, continues with available alternatives, and does not retry that initialization for the same task unless the user asks

### Requirement: Off mode disables plugin and model initialization
In `off` mode the plugin SHALL neither schedule background initialization nor direct the model to initialize missing artifacts. It SHALL keep the bundled CLI, workflow commands, and manual initialization available when the user explicitly requests them; the model SHALL obtain that explicit request before initializing.

#### Scenario: Off mode leaves missing artifacts untouched
- **WHEN** the mode is `off` and a session opens a project missing both artifacts
- **THEN** neither background initialization nor model-initiated initialization occurs

#### Scenario: Explicit user request still initializes
- **WHEN** the mode is `off` and the user explicitly asks to initialize a tool
- **THEN** the bundled initialization may run

### Requirement: Model guidance has one mode-aware authority
Model-facing guidance for initialization, CodeGraph, and the OpenSpec workflow SHALL agree with the active mode. The CodeGraph tool description SHALL NOT unconditionally tell the model to initialize an unindexed workspace, and workflow prompts SHALL NOT require a separate confirmation when `smart` mode already grants permission. Saving a mode SHALL guide subsequent turns and new sessions without a restart, while an operation already running may finish.

#### Scenario: Smart mode is not contradicted by workflow prompts
- **WHEN** `smart` mode grants initialization for a Full change and a workflow skill or `/openspec` prompt is loaded
- **THEN** the combined instructions do not also require stopping to ask for initialization permission

#### Scenario: Automatic and off modes do not reuse smart instructions
- **WHEN** the mode is `always` or `off`
- **THEN** the model is not told to decide whether to run project initialization on its own

#### Scenario: A saved change applies without restart
- **WHEN** the user saves a different mode on the settings page
- **THEN** subsequent prompt assembly and subsequent new sessions follow the new mode without restarting the plugin
