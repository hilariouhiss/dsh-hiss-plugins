/**
 * Profile System
 *
 * Defines workflow profiles that control which workflows are installed.
 * Profiles determine WHICH workflows; delivery (in global config) determines HOW.
 */
import type { Profile } from './global-config.js';
/**
 * Core workflows included in the 'core' profile.
 * These provide the streamlined experience for new users.
 */
export declare const CORE_WORKFLOWS: readonly ["propose", "explore", "apply", "update", "sync", "archive"];
/**
 * All available workflows in the system.
 */
export declare const ALL_WORKFLOWS: readonly ["propose", "explore", "new", "continue", "apply", "update", "ff", "sync", "archive", "bulk-archive", "verify", "onboard"];
export type WorkflowId = (typeof ALL_WORKFLOWS)[number];
export type CoreWorkflowId = (typeof CORE_WORKFLOWS)[number];
/**
 * The router skill's id. The router is the entry point to the workflows, not a
 * workflow a profile picks, so it is in neither list above.
 */
export declare const ROUTER_WORKFLOW = "router";
/** Every id that installs a skill: the workflows a profile can pick, and the router. */
export declare const SKILL_WORKFLOWS: readonly ["propose", "explore", "new", "continue", "apply", "update", "ff", "sync", "archive", "bulk-archive", "verify", "onboard", "router"];
export type SkillWorkflowId = (typeof SKILL_WORKFLOWS)[number];
/**
 * What a profile's workflows install: those workflows and the router. A
 * profile with no workflows installs nothing, so it gets no router either.
 */
export declare function withRouter(workflows: readonly string[]): readonly string[];
/**
 * Resolves which workflows should be active for a given profile configuration.
 *
 * - 'core' profile always returns CORE_WORKFLOWS
 * - 'custom' profile returns the provided customWorkflows and required dependencies
 */
export declare function getProfileWorkflows(profile: Profile, customWorkflows?: string[]): readonly string[];
//# sourceMappingURL=profiles.d.ts.map