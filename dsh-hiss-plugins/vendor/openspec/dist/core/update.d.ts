/**
 * Update Command
 *
 * Refreshes OpenSpec skills and commands for configured tools.
 * Supports profile-aware updates, delivery changes, migration, and smart update detection.
 */
import { type FileView } from './file-view.js';
import { type UpdatePlan } from './update-plan.js';
/**
 * Options for the update command.
 */
export interface UpdateCommandOptions {
    /** Force update even when tools are up to date */
    force?: boolean;
    /**
     * Record what the update would change and write nothing. Set by `plan()`;
     * callers use that instead of passing this directly.
     */
    dryRun?: boolean;
}
/**
 * Scans installed workflow artifacts (skills and managed commands) across all configured tools.
 * Returns the union of detected workflow IDs that match ALL_WORKFLOWS.
 *
 * Wrapper around the shared migration module's scanInstalledWorkflows that accepts tool IDs.
 */
export declare function scanInstalledWorkflows(projectPath: string, toolIds: string[], view?: FileView): string[];
export declare class UpdateCommand {
    private readonly force;
    private readonly dryRun;
    private editedGlobalPromptsReported;
    private recorder;
    /** Whether a dry run reached a prompt that an interactive update shows. */
    private asks;
    /** Whether OpenSpec's skills are installed for this machine. */
    private hasGlobalSkills;
    /** The workflows the project update settled on, for the global refresh that follows it. */
    private settledWorkflows;
    private globalPlan?;
    private ops;
    constructor(options?: UpdateCommandOptions);
    /**
     * Reports what `execute` would add, change or delete, writing nothing.
     *
     * Same code path as the real update: the plan is recorded by the write seam
     * the generation loop already goes through, so it cannot drift from it.
     */
    plan(projectPath: string): Promise<UpdatePlan>;
    /**
     * Whether to prompt the user now. Every prompt checks this first. A dry run
     * records the prompt in `asks` and carries on as a non-interactive update.
     */
    private shouldPrompt;
    /** Prints progress on a real run, stays quiet while planning. */
    private log;
    /** A spinner on a real run, a no-op while planning. */
    private startSpinner;
    /**
     * Refreshes OpenSpec skills and commands for all configured tools,
     * regenerating artifacts according to the effective profile and delivery mode.
     *
     * @param projectPath - Path to the project root containing the openspec directory
     */
    execute(projectPath: string): Promise<void>;
    /**
     * The profile the project part of this run settled on, which a dry run has
     * not saved; outside a project, the saved one.
     */
    private globalWorkflows;
    /**
     * A project that keeps its own skills leaves the global ones alone. When
     * those are out of date, say how to update them.
     */
    private mentionStaleGlobalSkills;
    /** A scope choice can lead to init instead of the default project update. */
    private refreshGlobalSkills;
    private updateProject;
    /**
     * Writes the shared copy in `.agents/skills/`, the links, and moves old
     * per-tool copies, once per run, when any tool that shares that folder is
     * being refreshed. If the shared copy itself can't be written, every tool
     * sharing it fails with that error, so nothing old of theirs is cleaned up
     * in this run.
     */
    private installSharedSkillsForRun;
    /**
     * Where a real update throws for failed tools, it also stops. A dry run
     * stops at the same point - so it plans nothing the real update would not
     * reach - but returns instead of throwing: the failures are already in the
     * plan, and the caller still gets every change planned before them.
     *
     * @returns whether the update stops here.
     */
    private stopIfUpdateFailed;
    /** The tree as the real update would see it at this point. */
    /**
     * Set when legacy files were found but their cleanup did not run (no
     * --force off a terminal, or the user said no). Nothing earlier releases
     * left is then removed in this run either: the user has not agreed to it.
     */
    private legacyCleanupSkipped;
    private get view();
    /** The update's write seam, in the shape modules with their own writers take. */
    private fileOps;
    /**
     * Plans the moves out of former tool roots that a non-interactive update
     * makes, against the tree as planned so far.
     */
    private planLegacyToolMoves;
    private syncCopilotCloudFiles;
    /**
     * Tools whose skill files (SKILL.md and any references) no longer match
     * what this CLI generates.
     *
     * Skill freshness was decided solely by the `generatedBy:` line, so a body
     * edited after generation — a "helpful" PR touching `.claude/skills/**`, a
     * dotfile sync, another agent — left `update` reporting the install healthy.
     * A missing SKILL.md is left to the profile-sync check, which already knows
     * what a partial install means. A missing reference is drift: the skill is
     * there but points at a file that isn't.
     */
    private findToolsWithDriftedSkills;
    /**
     * Cleans up what earlier releases left behind that the current one never
     * writes: old copies under a tool's former root, and files at paths no tool
     * reads any more. Only untouched release output is removed; anything that
     * differs is kept and, for former roots, reported when `reportKept`.
     */
    private removeEarlierReleaseLeftovers;
    /**
     * Display message when all tools are up to date.
     */
    private displayUpToDateMessage;
    /**
     * Display the update plan showing which tools need updating.
     */
    private displayUpdatePlan;
    /**
     * Shows manual setup notes for configured tools that need extra
     * configuration before they pick up generated files.
     */
    private displaySetupNotes;
    /**
     * Detects new tool directories that aren't currently configured and displays a hint.
     */
    private detectNewTools;
    /**
     * Prints the profile notes, in order, with one pointer at
     * `openspec config profile` rather than three.
     *
     * Every note is evaluated: reading them as one short-circuited `||` chain
     * would swallow whichever ran second.
     */
    private displayProfileNotes;
    /**
     * Displays a note about extra workflows installed that aren't in the current profile.
     */
    private displayExtraWorkflowsNote;
    /**
     * Point out core workflows a custom profile is missing, so releases that
     * grow CORE_WORKFLOWS stay discoverable. Keep custom profiles user-owned;
     * do not mutate them.
     */
    private displayMissingCoreWorkflowsNote;
    /**
     * Fallback pointer to the workflows the profile leaves out.
     *
     * `update` already points at `openspec config profile` when files drift from
     * the profile, and when a custom profile is missing core workflows. Neither
     * fires for the default `core` profile, so the user `update` is most likely
     * to be helping — the one who ran it because a command they read about never
     * appeared — learns nothing (#1076). This covers that gap.
     *
     * Silent when another note already pointed at the same command, and when no
     * tool is configured: adding workflows would write nothing there.
     */
    private displayOptionalWorkflowsNote;
    private reportKeptInPlace;
    private offerConsentedLegacyMigrations;
    /**
     * Detect and handle legacy OpenSpec artifacts.
     * Unlike init, update warns but continues if legacy files found in non-interactive mode.
     * Returns array of tool IDs that were newly configured during legacy upgrade.
     */
    private handleLegacyCleanup;
    /**
     * Cleans approved repo-local legacy artifacts before configured tools refresh.
     */
    private performImmediateLegacyCleanup;
    /**
     * Cleans approved global Codex prompts after configured tools refresh so newly
     * installed replacement skills can retire their prompts in the same run.
     */
    private performDeferredGlobalPromptCleanup;
    /**
     * Lists home-folder prompts with OpenSpec's file names that the user
     * edited: kept by every cleanup, so said once per run.
     */
    private reportEditedGlobalPrompts;
    /**
     * Perform cleanup of legacy artifacts.
     */
    private performLegacyCleanup;
    /**
     * Upgrades unconfigured legacy tools into the skills-based setup and carries
     * workflow overrides for migrations that should mirror legacy Codex prompts.
     */
    private upgradeLegacyTools;
}
//# sourceMappingURL=update.d.ts.map