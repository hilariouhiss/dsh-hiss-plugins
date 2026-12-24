# Spec Delta

## MODIFIED Requirements

### Requirement: Plugin-authored skills keep their names and invocation

The plugin-authored skills — the unified workflow entry, the planning-chain replacements, the automatic fix, feature, review and init skills, `simplify`, and the conditional `conventional-commits` and `keep-a-changelog` skills — SHALL stay registered under their current names with their current model and user invocation rules. The two convention skills SHALL be model-invocable only and SHALL be registered only while their own switch is enabled.

#### Scenario: Automatic skills after the rename

- **WHEN** a session lists model-invocable skills with both convention switches enabled
- **THEN** `hiss-fix`, `hiss-feat`, `hiss-review`, `hiss-init`, `conventional-commits` and `keep-a-changelog` are model-only and `simplify` is both model- and user-invocable

#### Scenario: Convention skills are not shipped when their switch is off

- **WHEN** both convention switches are disabled
- **THEN** neither `conventional-commits` nor `keep-a-changelog` is registered in any layer
