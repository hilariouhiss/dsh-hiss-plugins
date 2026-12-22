# subagent-defaults Specification

## Purpose
Let users configure multiple specialist Subagents after installing dsh-hiss-plugins, each with its own name, model, model-facing description, and prompt, and let the model invoke them through the native `subagent` tool.

## ADDED Requirements

### Requirement: Settings persist validated Subagent profiles
The plugin SHALL persist a `subagents` array of `{ name, model, tools, description, prompt }` profiles. Names SHALL be unique valid Subagent names; descriptions SHALL be non-empty single-line strings; prompts SHALL be strings; models SHALL be null or carry non-empty provider and model ids; tools SHALL be one of the five access presets. Invalid writes SHALL be refused without changing stored values; invalid stored entries and legacy single-Subagent fields SHALL be dropped when reading.

#### Scenario: Save multiple profiles
- **WHEN** the user saves a valid list of two profiles
- **THEN** the next read returns both trimmed profiles alongside `initMode`

#### Scenario: Refuse invalid profile list
- **WHEN** a write repeats a name, uses an invalid name, omits a description, supplies a non-string prompt, or gives a malformed model
- **THEN** the route returns an invalid-value error and the stored settings stay unchanged

#### Scenario: Legacy document
- **WHEN** an existing settings document has single-Subagent fields or invalid profile entries
- **THEN** reading returns only the valid profile list and preserves the initialization mode migration

### Requirement: Settings page manages multiple Subagent profiles
The settings page SHALL list addable and removable Subagent profile blocks with Name, Model, Description, and Prompt controls in Chinese and English. Model choices SHALL include the advertised catalog, saved unavailable routes, and a no-override option. Draft edits SHALL become one settings write on Save; validation SHALL block invalid names, duplicates, or missing descriptions before writing, and failed writes SHALL keep drafts.

#### Scenario: Render and save profiles
- **WHEN** the settings page loads with configured profiles
- **THEN** it shows each profile's values and saving changed or added profiles posts the normalized list

#### Scenario: Remove a profile
- **WHEN** the user removes a profile and saves
- **THEN** the saved list omits that profile

#### Scenario: Invalid drafts are blocked
- **WHEN** a draft has an invalid or duplicate name or no description
- **THEN** no write is sent and the page reports the relevant rule

### Requirement: Settings page offers common Subagent templates
The page SHALL offer built-in templates for `code-reviewer`, `explorer`, `debugger`, `test-engineer`, and `doc-writer` in Chinese and English. Adding templates SHALL append only names absent from current drafts without changing existing profiles, and Save SHALL persist them.

#### Scenario: Add common templates
- **WHEN** the user clicks “添加常用子智能体” while one template name already exists
- **THEN** missing templates are appended as drafts with localized descriptions and prompts, the existing profile stays unchanged, and saving persists the combined list

### Requirement: Settings page offers per-profile tool availability
Each profile block SHALL offer a Tool access control with the presets read-only, read-only + web, read-write, read-write + web, and all (default). Templates SHALL preselect read-only for review/exploration and read-write for debugging/testing/documentation. The hint SHALL note that restricted presets exclude MCP and further delegation and that shell commands can reach the network.

#### Scenario: Choose a tool preset
- **WHEN** the user selects read-only for a profile and saves
- **THEN** the saved profile carries `tools: "read-only"` and renders that selection after saving

### Requirement: Native subagent calls resolve configured profiles
The carrier row SHALL advertise configured profile names and descriptions in a literal system-prompt section. When a native `subagent` activation names a configured profile, the plugin SHALL prepend its non-empty prompt and apply its model when the provider supports `agentOptions`; duplicate sibling names SHALL retry with numeric suffixes. Non-matching requests SHALL pass through unchanged, and unload SHALL restore the wrapper.

#### Scenario: Selected profile applies prompt and model
- **WHEN** a delegation names a configured profile with a model and prompt
- **THEN** the child receives the prompt prefix and the configured route

#### Scenario: Generic delegation stays unchanged
- **WHEN** a delegation omits the name or names no configured profile
- **THEN** the request passes through unchanged

#### Scenario: Duplicate profile name
- **WHEN** a configured profile name is already used by a sibling
- **THEN** the delegation retries with the first free suffixed name

### Requirement: Restricted profiles limit child tools
For an in-process child with a restricted tool preset, the plugin SHALL apply the restriction before its first model step and guard disallowed calls. Read-only SHALL allow only read/search tools; web presets SHALL add web tools; read-write presets SHALL add write and shell tools. Restricted presets SHALL exclude MCP, delegation, and unknown tools; disposal SHALL lift masks and guard entries.

#### Scenario: Read-only profile
- **WHEN** a read-only profile starts a local child
- **THEN** the child can see and call read/search tools while write, shell, web, MCP, and delegation tools are hidden and guarded

#### Scenario: Read-write profile
- **WHEN** a read-write profile starts a local child
- **THEN** read, file-edit, and shell tools are allowed while web, MCP, and delegation tools stay denied

#### Scenario: Unrestricted or disposed child
- **WHEN** a profile uses all tools or the child is disposed
- **THEN** no restriction is applied, or the applied restriction and guard entry are removed
