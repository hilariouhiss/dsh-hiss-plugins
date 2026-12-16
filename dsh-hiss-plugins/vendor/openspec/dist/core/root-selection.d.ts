/**
 * Shared OpenSpec root resolution for normal commands.
 *
 * Normal commands (`new change`, `status`, `instructions`, `list`, `show`,
 * `validate`, `archive`) resolve one OpenSpec root through this module:
 *
 * - `--store <id>` selects a store's root: the checkout the command is
 *   standing in, else the checkout bound to a dedicated project that declares
 *   the store, else the registered checkout.
 * - Without `--store`, the nearest ancestor containing `openspec/` wins.
 *   Leftover workspace view state is never considered a root here.
 * - With no nearest root, a global `defaultStore` (if set) is the last
 *   machine-level fallback before the selection hint error.
 * - With no nearest root and no default, registered stores produce a
 *   selection hint error; otherwise commands may treat the current
 *   directory as an implicit root.
 *
 * Diagnostic codes reuse the store taxonomy where an error passes
 * through unchanged (`invalid_store_id`, metadata parse failures);
 * resolver-specific failures use the normal-command codes below
 * (`unknown_store`, `no_registered_stores`, `store_identity_mismatch`,
 * `unhealthy_store_root`, `store_path_not_supported`,
 * `invalid_store_pointer`, `no_root_with_registered_stores`,
 * `no_openspec_root`), plus the dedicated checkout codes
 * (`store_checkout_unbound`, `store_checkout_binding_invalid`,
 * `store_checkout_project_mismatch`).
 */
import { type PlanningHome } from './planning-home.js';
export type OpenSpecRootSource = 'store' | 'declared' | 'global_default' | 'nearest' | 'implicit';
export interface StoreSelectorOptions {
    store?: string;
    storePath?: string;
}
export interface ResolveOpenSpecRootOptions extends StoreSelectorOptions {
    startPath?: string;
    allowImplicitRoot?: boolean;
    globalDataDir?: string;
}
export interface ResolvedOpenSpecRoot {
    path: string;
    changesDir: string;
    specsDir: string;
    archiveDir: string;
    defaultSchema: 'spec-driven';
    source: OpenSpecRootSource;
    storeId?: string;
    /** Set when the root is a dedicated checkout: the binding file that named it. */
    bindingPath?: string;
}
export type RootSelectionRecovery = 'agent' | 'user';
export interface RootSelectionDiagnostic {
    severity: 'error';
    code: string;
    message: string;
    target?: string;
    fix?: string;
    /**
     * Who carries out `fix`: `agent` means an agent may do it unasked and retry,
     * `user` means stop and report. Absent means no permission to act.
     */
    recovery?: RootSelectionRecovery;
}
export declare class RootSelectionError extends Error {
    readonly diagnostic: RootSelectionDiagnostic;
    constructor(message: string, code: string, options?: {
        target?: string;
        fix?: string;
        recovery?: RootSelectionRecovery;
    });
}
export declare function isRootSelectionError(error: unknown): error is RootSelectionError;
export declare function canonicalDirectory(startPath: string): string;
/**
 * The metadata-identity and root-health stages of registered-store
 * resolution, as a non-throwing result. `resolveStoreRoot` maps each
 * failure kind to its established error; the reference index assembler
 * maps them to warnings. One shared inspection path — never fork it.
 */
export type RegisteredStoreInspection = {
    kind: 'ok';
    canonicalRoot: string;
} | {
    kind: 'metadata_error';
    error: unknown;
} | {
    kind: 'metadata_missing';
    metadataPath: string;
} | {
    kind: 'metadata_id_mismatch';
    actualId: string;
} | {
    kind: 'unhealthy_root';
    problems: string;
};
export declare function inspectRegisteredStore(id: string, storeRoot: string): Promise<RegisteredStoreInspection>;
/**
 * Classifies the nearest `openspec/` directory (slice 3.2): a planning
 * shape (specs/ or changes/ directories) is a real root and wins —
 * fallback never override. A config-only directory with a `store:`
 * pointer resolves the declared store; without one, it stays a root
 * (today's behavior for freshly initialized minimal roots).
 */
/**
 * The nearest-root walk, qualified: an `openspec/` DIRECTORY alone is
 * not a root — it must carry a planning shape or a config file.
 * Without this, the recommended `~/openspec/<id>` store layout would
 * make $HOME a phantom root that captures every command under the
 * home tree.
 */
export declare function findQualifyingRootSync(startPath: string): string | null;
/**
 * The registered checkout of a store and its remote, or null when the store
 * is not registered (registration is optional for dedicated checkouts). A
 * registry that cannot be read throws: bind uses this to refuse the shared
 * checkout, and a failed check is not an absent registration.
 */
export declare function readRegisteredCheckout(id: string, globalDataDir?: string): Promise<{
    path: string;
    remote?: string;
} | null>;
/**
 * A command that runs in a nested Git checkout (worktree, clone, submodule)
 * with no openspec/ of its own must not use the enclosing project's binding:
 * that binding belongs to a different checkout of the code.
 */
export declare function assertNotNestedGitCheckout(startPath: string, projectRoot: string): void;
/**
 * Whether `checkoutPath` is a healthy checkout of store `id`. Bind and
 * resolution share this, so a path bind accepts is one resolution accepts.
 */
export declare function checkStoreCheckout(id: string, checkoutPath: string): Promise<{
    root: string;
} | {
    problem: string;
}>;
/**
 * Resolve the OpenSpec root for a command, in precedence order: `--store <id>`,
 * the nearest local `openspec/` directory, the global `defaultStore`, then the
 * registered-store hint (which names a store matching the repo's origin, if
 * any) or an implicit root.
 */
export declare function resolveOpenSpecRoot(options?: ResolveOpenSpecRootOptions): Promise<ResolvedOpenSpecRoot>;
export interface RootOutput {
    path: string;
    source: OpenSpecRootSource;
    store_id?: string;
    /** Present when the root is a dedicated checkout: the binding file used. */
    binding?: string;
}
export declare function toRootOutput(root: ResolvedOpenSpecRoot): RootOutput;
/**
 * A store-selected root — explicit `--store`, a declared pointer, or the
 * global default. Cross-root behavior (absolute paths, --store hints,
 * suppressed noun-form suggestions) keys on this, never on `source` directly.
 */
export declare function isStoreSelectedRoot(root: ResolvedOpenSpecRoot): root is ResolvedOpenSpecRoot & {
    storeId: string;
};
/**
 * The project on the current path whose `store:` pointer names `storeId`,
 * as a canonical path (the root walk resolves aliases). Null when the
 * nearest root is a real planning root or points at a different store.
 */
export declare function findDeclaringProjectRoot(storeId: string, startPath?: string): string | null;
/**
 * Human-mode verification signal for a selected store. Written to stderr so
 * raw-Markdown and agent-consumed stdout payloads stay clean.
 */
export declare function emitStoreRootBanner(root: ResolvedOpenSpecRoot): void;
/**
 * Keeps follow-up command hints inside the selected store: a hint a user can
 * paste verbatim must carry `--store <id>` when a store was selected.
 */
export declare function withStoreFlag(root: ResolvedOpenSpecRoot, command: string): string;
/**
 * Compatibility bridge for workflow code that still expects a PlanningHome.
 * The planning home is always repo-shaped.
 */
export declare function toPlanningHome(root: ResolvedOpenSpecRoot): PlanningHome;
/**
 * Gets the presets linked from a root ready, and stops if one can't be used.
 * A store's own config.yaml decides which presets are linked.
 */
export declare function preparePresetsForRoot(root: ResolvedOpenSpecRoot, output?: {
    json?: boolean;
}): Promise<void>;
/**
 * CLI adapter shared by the supported commands. In JSON mode a resolution
 * failure is reported as a machine-readable payload on stdout (no human prose
 * or blank lines) with a non-zero exit code; the caller must return when this
 * resolves to null. In human mode the error propagates to the command's
 * standard error handling so message text and exit behavior stay consistent.
 */
export declare function resolveRootForCommand(selector: StoreSelectorOptions, output?: {
    json?: boolean;
    failurePayload?: Record<string, unknown>;
    /** Commands that require an existing root set this to false. */
    allowImplicitRoot?: boolean;
    /** Commands that don't use presets, or that fix links to them, set this to false. */
    preparePresets?: boolean;
}): Promise<ResolvedOpenSpecRoot | null>;
//# sourceMappingURL=root-selection.d.ts.map