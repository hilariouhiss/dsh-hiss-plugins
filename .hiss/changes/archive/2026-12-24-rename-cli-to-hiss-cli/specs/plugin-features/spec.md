# Spec Delta

## MODIFIED Requirements

### Requirement: One row registers every feature

The single row SHALL register the host commands `/init`, `/fix`, `/feat`, `/review`, `/hiss`, `/ponytail` and `/workflow`, the runtime skill pack, the workflow, ponytail, initialization, rules and CodeGraph prompt sections, the bundled CodeGraph MCP server, the Subagent profiles with their combined reporting, the settings route, and project initialization. No feature SHALL depend on a separate row being enabled, and `/openspec` SHALL NOT be registered as a host command.

#### Scenario: Fresh profile activation

- **WHEN** a profile with the bundle installed starts
- **THEN** every command, skill, prompt section and integration above is active without enabling anything else and `/hiss` is registered instead of `/openspec`

#### Scenario: Nothing to switch

- **WHEN** a user looks for a way to disable one feature from the plugin's own pages
- **THEN** the plugin offers no per-feature switch
