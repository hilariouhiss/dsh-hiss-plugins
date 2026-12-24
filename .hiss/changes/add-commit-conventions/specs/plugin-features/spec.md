# Spec Delta

## MODIFIED Requirements

### Requirement: One row registers every feature

The single row SHALL register the host commands `/init`, `/fix`, `/feat`, `/review`, `/hiss`, `/ponytail` and `/workflow`, the runtime skill pack, workflow, ponytail, initialization, rules, commit-convention and CodeGraph prompt sections, bundled CodeGraph MCP, Subagent profiles and combined reporting, the settings route, project initialization, and convention skill and managed-hook sync. No feature SHALL need a separate row, and `/openspec` SHALL NOT be registered.

#### Scenario: Fresh profile activation

- **WHEN** a profile with the bundle installed starts
- **THEN** every command, skill, prompt section and integration above is active without enabling anything else and `/hiss` is registered instead of `/openspec`

#### Scenario: Nothing to switch

- **WHEN** a user looks for a way to disable one feature from the plugin's own pages
- **THEN** the plugin offers no per-feature switch other than the two commit-convention switches
