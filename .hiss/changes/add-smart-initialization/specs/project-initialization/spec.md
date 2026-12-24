# project-initialization Specification

## Purpose

Lets the user choose how dsh-hiss-work initializes missing CodeGraph and OpenSpec project artifacts: automatically in the background, selectively by the model for the current task, or not at all.

## ADDED Requirements

### Requirement: Initialization mode is one persisted setting
The plugin SHALL persist the initialization mode as `initMode` in its settings document, with only `always`, `smart`, and `off` valid. A valid `initMode` SHALL win; otherwise both legacy switches being `true` SHALL map to `always` and every other missing, corrupt, or unrecognized value SHALL read as `off`. Settings writes SHALL be atomic and retain the document's other owned settings; an invalid mode or key SHALL be refused without changing the saved value.

#### Scenario: Fresh or corrupt settings
- **WHEN** the settings file is missing, unreadable, corrupt JSON, or lacks a valid mode and legacy switches
- **THEN** reading returns `off`

#### Scenario: Valid mode round-trips
- **WHEN** the user saves `always`, `smart`, or `off`
- **THEN** the next read returns that mode and the saved document retains its other settings

#### Scenario: Saving another setting preserves the mode
- **WHEN** the user saves another owned setting while a valid `initMode` is stored
- **THEN** the saved document keeps that mode

#### Scenario: Invalid update is refused
- **WHEN** a settings request supplies an unknown key or a mode other than `always`, `smart`, or `off`
- **THEN** the request fails and the saved value is unchanged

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
The plugin's Settings section SHALL replace the two per-tool initialization switches with one native control labelled 初始化 in Chinese and Initialization in English. Its three choices SHALL be 总是 / 智能 / 关闭 in Chinese and Always / Smart / Off in English, respectively. It SHALL reflect the saved mode, disable the control while saving, show a failed save as an error, and keep the previously saved mode on failure.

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
When `initMode` is `always`, a new session SHALL plan background runs for missing artifacts: bundled CodeGraph initialization for `.codegraph` and bundled OpenSpec (`hiss-cli`) initialization for `.hiss`. The project root SHALL be the nearest ancestor with `.git`, or the session directory otherwise. Runs SHALL stay non-blocking and preserve sandbox policy, read-only skips, cross-process locking, and log-only failures. `smart` and `off` SHALL NOT start background initialization.

#### Scenario: Automatic mode initializes both tools
- **WHEN** the mode is `always` and a new writable session opens a project missing both artifacts
- **THEN** both bundled initializations run in the background in the project root without blocking the session

#### Scenario: Existing artifacts are skipped
- **WHEN** the mode is `always` and one artifact already exists
- **THEN** automatic mode skips the corresponding initialization and keeps the other missing artifact eligible

#### Scenario: Read-only sessions start nothing
- **WHEN** the mode is `always` and the session is read-only
- **THEN** automatic mode schedules no initialization and the session still opens

#### Scenario: Failure stays isolated
- **WHEN** a background initialization exits nonzero, times out, or is aborted
- **THEN** the plugin logs the outcome, releases the lock, and the session continues

#### Scenario: Non-automatic modes never start background initialization
- **WHEN** a new session opens in `smart` or `off` mode
- **THEN** the plugin schedules no background initialization

### Requirement: Smart mode lets the model choose per tool
In `smart` mode the model SHALL receive standing permission to decide independently whether each missing artifact warrants initialization for the current task, choosing either tool, both, or neither. CodeGraph SHALL initialize only when `.codegraph` is missing and the task needs structural exploration; OpenSpec only when `.hiss` is missing and the task is a Full change or explicitly requests OpenSpec. Direct and Focused tasks SHALL NOT initialize OpenSpec unless the user explicitly requests it.

#### Scenario: Full change permits OpenSpec
- **WHEN** the mode is `smart`, the project has no `.hiss`, and the task is classified as a Full change
- **THEN** the model guidance permits running the bundled OpenSpec initialization directly for that task

#### Scenario: Explicit OpenSpec request permits initialization
- **WHEN** the mode is `smart`, the project has no `.hiss`, and the user explicitly requests OpenSpec for a small task
- **THEN** the model guidance permits running the bundled OpenSpec initialization for that task

#### Scenario: Light tasks skip OpenSpec
- **WHEN** the mode is `smart` and the task is Direct or Focused without an explicit OpenSpec request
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
When the model chooses to initialize in `smart` mode, it SHALL first confirm the artifact is missing, then run the bundled command for that tool in the project root through its normal shell tool. It SHALL NOT install a global CLI, download another runtime, require extra user confirmation, or bypass the session sandbox. It SHALL skip read-only sessions and treat a failed run as non-fatal without retrying that initialization for the same task unless the user asks.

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
In `off` mode the plugin SHALL neither schedule background initialization nor direct the model to initialize missing artifacts. It SHALL keep the bundled commands, workflow commands, and manual initialization available when the user explicitly requests them; the model SHALL obtain that explicit request before initializing.

#### Scenario: Off mode leaves missing artifacts untouched
- **WHEN** the mode is `off` and a session opens a project missing both artifacts
- **THEN** neither background initialization nor model-initiated initialization occurs

#### Scenario: Explicit user request still initializes
- **WHEN** the mode is `off` and the user explicitly asks to initialize a tool
- **THEN** the bundled initialization may run

### Requirement: Model guidance has one mode-aware authority
Model-facing guidance for initialization, CodeGraph, and the OpenSpec workflow SHALL agree with the active mode. The CodeGraph tool description SHALL NOT unconditionally tell the model to initialize an unindexed workspace, and workflow prompts SHALL NOT require extra confirmation when `smart` mode already grants permission. Saving a mode SHALL guide subsequent turns and new sessions without a restart, while an operation already running may finish.

#### Scenario: Smart mode is not contradicted by workflow prompts
- **WHEN** `smart` mode grants initialization for a Full change and a workflow skill or `/hiss` prompt is loaded
- **THEN** the combined instructions do not also require stopping to ask for initialization permission

#### Scenario: CodeGraph guidance stays descriptive
- **WHEN** CodeGraph guidance is assembled
- **THEN** it names the bundled tool and `projectPath` without instructing the model to initialize the workspace

#### Scenario: Automatic and off modes do not reuse smart instructions
- **WHEN** the mode is `always` or `off`
- **THEN** the model is not told to decide whether to run project initialization on its own

#### Scenario: A saved change applies without restart
- **WHEN** the user saves a different mode on the settings page
- **THEN** subsequent prompt assembly and subsequent new sessions follow the new mode without restarting the plugin
