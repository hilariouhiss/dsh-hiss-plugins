# Spec Delta

## Purpose

Let a parent Agent receive one combined completion notice once a configured share of its concurrently running Subagents has settled, with any remaining children reporting directly on their own settlement.

## ADDED Requirements

### Requirement: Configure the combined report ratio
The plugin SHALL store an optional integer `subagentReportRatio` from 1 through 100, defaulting to 80 when missing or invalid. The settings route SHALL accept only in-range integers and leave stored settings unchanged on refusal. The settings page SHALL show the effective value, reject invalid drafts without saving, and persist a valid value.

#### Scenario: Default and valid ratio
- **WHEN** the settings document omits the ratio or contains an out-of-range, fractional, or non-numeric value
- **THEN** the effective ratio is 80, while a stored integer from 1 through 100 is preserved

#### Scenario: Settings route validates the ratio
- **WHEN** a settings write sets `subagentReportRatio` to 1, 100, or an integer between them
- **THEN** the value is saved and returned, while 0, 101, 80.5, strings, and missing values are refused without a write

#### Scenario: Settings page edits the ratio
- **WHEN** the settings page loads without a stored ratio, or the user enters an invalid or valid whole-number percentage
- **THEN** it displays 80, blocks an invalid draft with a localized error without saving, and saves a valid value through the settings route

### Requirement: Flush a combined notice at the configured share
For each direct parent, the plugin SHALL collect parent-delivered activations and hold their outcomes. When settled unreported children `K` out of started children `N` satisfy `K * 100 >= ratio * N`, it SHALL deliver those `K` outcomes in one combined notice and mark still-running children as direct reporters. The ratio SHALL be snapshot when the collecting group starts.

#### Scenario: Share reached before all children finish
- **WHEN** five children start under the 80% default and four settle while the fifth is still running
- **THEN** the four settled outcomes are delivered together and the fifth is not included yet

#### Scenario: Threshold not yet reached
- **WHEN** two of five children have settled under the 80% default
- **THEN** both outcomes stay held and no notice is delivered

#### Scenario: New child joins a collecting group
- **WHEN** A is pending under a collecting group and B starts before the group flushes
- **THEN** B joins that group, the started total increases, and the group keeps the ratio captured at its start

#### Scenario: Single child uses the same rule
- **WHEN** one child is started and settles under any valid ratio
- **THEN** its 1 of 1 result meets the share and is delivered once through the shared notice builder

### Requirement: Remaining children report directly
After a collecting group flushes, each still-running child in that group SHALL report its own outcome directly when it settles, without waiting for other remaining children. Activations started after the flush SHALL form a fresh collecting group using the ratio current at that start.

#### Scenario: Last child reports directly
- **WHEN** four of five children flush at 80% and the fifth settles later
- **THEN** the fifth produces its own single-child notice when it settles

#### Scenario: Children after a flush start a new group
- **WHEN** two children start after an earlier group has flushed
- **THEN** those two follow the threshold rule again and are never included in the earlier notice

#### Scenario: Ratio changes after a group starts
- **WHEN** the saved ratio changes while a collecting group is still pending
- **THEN** that group keeps its snapshotted ratio and only a newly started group uses the new value

### Requirement: Combined and direct notices share one format
One notice builder SHALL handle any number of entries in start order. Each entry SHALL include the child's runtime name, stop status or rejection detail, diagnostic when present, closing text blocks, or an explicit no-closing-text line. Structured results SHALL be included, and one child's failure SHALL NOT block reporting its siblings.

#### Scenario: Mixed outcomes
- **WHEN** settled children include a completed child with text and structured output, a failed or aborted child with a diagnostic, and a child with no closing text
- **THEN** the same notice builder lists all of them in start order with their respective statuses and content

#### Scenario: Activation result rejects
- **WHEN** one child's activation result promise rejects while another settles successfully
- **THEN** the notice still includes the successful child and reports the rejected child by name with its failure message

### Requirement: Parent delivery and lifecycle stay safe
The plugin SHALL deliver each notice once to the original live parent as one model-visible user message, waking an idle parent with a follow-up or steering an active parent. Direct child-to-parent messages SHALL remain independent. Disposed or replaced parents SHALL receive nothing. Unloading SHALL restore native startup for new activations while intercepted groups still finish reporting once.

#### Scenario: Idle and active parent delivery
- **WHEN** a flush or direct report is ready while the parent is idle, or while it is still running
- **THEN** the idle parent receives one follow-up message, and the active parent receives one steering message

#### Scenario: Parent is gone
- **WHEN** the original parent has been disposed before delivery
- **THEN** no notice is delivered or retained for that parent

#### Scenario: Unload during a collecting group
- **WHEN** the carrier row unloads while an intercepted group is pending and a new child starts afterwards
- **THEN** the new child uses native parent delivery, while the pending intercepted group still applies its ratio and reports once

#### Scenario: Start failure and caller delivery
- **WHEN** a start request throws, or a request already uses caller delivery
- **THEN** a failed start is not buffered and caller-delivered activation requests pass through unchanged
