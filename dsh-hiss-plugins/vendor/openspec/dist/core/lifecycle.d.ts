/**
 * Lifecycle actions: named agent instructions a project attaches to workflow
 * hooks under `lifecycle:` in openspec/config.yaml.
 *
 * OpenSpec only resolves which actions are configured for a hook. It runs
 * nothing: the calling agent or orchestrator handles each action itself.
 *
 * The reader here is strict on purpose (unknown keys fail closed), and it is
 * separate from the forgiving `readProjectConfig`, so an invalid `lifecycle:`
 * block never affects commands that do not use it.
 */
import { type ResolvedOpenSpecRoot } from './root-selection.js';
import { type Preset } from './presets/preset.js';
/** The built-in hooks OpenSpec's own skills invoke. Tracked by name. */
export declare const LIFECYCLE_HOOKS: readonly ["change.create.before", "change.create.completed", "change.apply.before", "change.apply.completed", "change.archive.before", "change.archive.completed"];
export declare const LIFECYCLE_MODES: readonly ["suggest", "auto"];
export type LifecycleMode = (typeof LIFECYCLE_MODES)[number];
export interface LifecycleActionConfig {
    instructions: string;
    title?: string;
    description?: string;
}
export interface LifecycleTriggerConfig {
    on: string;
    action: string;
    mode: LifecycleMode;
}
export interface LifecycleConfig {
    actions: Record<string, LifecycleActionConfig>;
    triggers: LifecycleTriggerConfig[];
}
/** One resolved action, as callers receive it. */
export interface LifecycleActionItem {
    id: string;
    mode: LifecycleMode;
    title: string;
    description?: string;
    instructions: string;
}
export type LifecycleConfigRead = {
    status: 'unconfigured';
} | {
    status: 'ok';
    config: LifecycleConfig;
    filePath: string;
} | {
    status: 'invalid';
    issues: string[];
    filePath: string;
    fix?: string;
};
/** The `lifecycleError` payload attached to instruction reads. */
export interface LifecycleError {
    message: string;
    issues: string[];
    fix: string;
}
/**
 * Returns a problem description for a hook name, or null when it is valid.
 * Valid names are the built-in hooks and `custom.<segment>(.<segment>)*`
 * with kebab-case segments.
 */
export declare function lifecycleHookProblem(hook: string): string | null;
/**
 * Strict reader for the `lifecycle:` block of one root's config file.
 * A file without `lifecycle:` (or no file at all) is unconfigured.
 */
export declare function readLifecycleConfig(projectRoot: string): LifecycleConfigRead;
/**
 * Lifecycle config for a resolved root. A Store root's own config decides,
 * with no repo-plus-store merging. A `lifecycle:` block in the pointer-only
 * repo config that selected the Store would otherwise be silently ignored,
 * so it is reported as invalid instead.
 */
export declare function readLifecycleConfigForRoot(root: ResolvedOpenSpecRoot, startPath?: string): LifecycleConfigRead;
/** Strict reader for the `lifecycle:` block of a preset. */
export declare function readPresetLifecycle(preset: Preset): LifecycleConfigRead;
/**
 * Lifecycle config for a change that uses a preset: the preset's actions and
 * triggers, followed by the project's.
 *
 * @param read - The preset's lifecycle config
 */
export declare function combineLifecycleConfigs(preset: Preset, read: LifecycleConfigRead, project: LifecycleConfigRead): LifecycleConfigRead;
/**
 * Checks the lifecycle config of a project and every preset it links. Returns
 * the problems it finds, or null if there's no lifecycle config to check.
 */
export declare function checkLifecycleConfigs(root: ResolvedOpenSpecRoot, startPath?: string): string[] | null;
/** Actions configured for one hook, in trigger order. Empty when none match. */
export declare function resolveLifecycleActions(config: LifecycleConfig, hook: string): LifecycleActionItem[];
export declare function toLifecycleError(read: Extract<LifecycleConfigRead, {
    status: 'invalid';
}>, root: ResolvedOpenSpecRoot): LifecycleError;
export type LifecycleOperation = 'create' | 'apply' | 'archive';
export interface OperationLifecycle {
    before?: LifecycleActionItem[];
    completed?: LifecycleActionItem[];
    handling: string;
}
export interface OperationLifecycleFields {
    lifecycle?: OperationLifecycle;
    lifecycleError?: LifecycleError;
}
/**
 * The optional `lifecycle` / `lifecycleError` fields for an operation read
 * against a resolved root, for a change that uses `preset`, if any. Both are
 * omitted when no trigger matches the operation's hooks.
 */
export declare function loadOperationLifecycle(root: ResolvedOpenSpecRoot, operation: LifecycleOperation, startPath?: string, preset?: Preset): OperationLifecycleFields;
//# sourceMappingURL=lifecycle.d.ts.map