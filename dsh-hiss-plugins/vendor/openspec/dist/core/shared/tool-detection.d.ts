/**
 * Tool Detection Utilities
 *
 * Shared utilities for detecting tool configurations and version status.
 */
import { type AIToolOption } from '../config.js';
import { type FileView } from '../file-view.js';
/**
 * Names of skill directories created by openspec init.
 */
export declare const SKILL_NAMES: readonly ["openspec-explore", "openspec-new-change", "openspec-continue-change", "openspec-apply-change", "openspec-update-change", "openspec-ff-change", "openspec-sync-specs", "openspec-archive-change", "openspec-bulk-archive-change", "openspec-verify-change", "openspec-onboard", "openspec-propose", "openspec"];
export type SkillName = (typeof SKILL_NAMES)[number];
/**
 * IDs of command templates created by openspec init.
 */
export declare const COMMAND_IDS: readonly ["explore", "new", "continue", "apply", "update", "ff", "sync", "archive", "bulk-archive", "verify", "onboard", "propose"];
export type CommandId = (typeof COMMAND_IDS)[number];
/**
 * Status of skill configuration for a tool.
 */
export interface ToolSkillStatus {
    /** Whether the tool has any skills configured */
    configured: boolean;
    /** Whether all skills are configured */
    fullyConfigured: boolean;
    /** Number of skills currently configured */
    skillCount: number;
}
/**
 * Version information for a tool's skills.
 */
export interface ToolVersionStatus {
    /** The tool ID */
    toolId: string;
    /** The tool's display name */
    toolName: string;
    /** Whether the tool has any skills or commands configured */
    configured: boolean;
    /**
     * The version of the tool's skill files: the generatedBy line one records,
     * or the current version for a shared skill that is this version's
     * published text (which carries no such line). Null when no skill says the
     * files are current (a commands-only install never is).
     */
    generatedByVersion: string | null;
    /** Whether the tool needs updating (version mismatch or missing) */
    needsUpdate: boolean;
}
/**
 * Gets the list of tools with skillsDir configured.
 */
export declare function getToolsWithSkillsDir(): string[];
/**
 * Whether a tool listed in `.agents/skills/.openspec-target` is still set up.
 * A tool OpenSpec gave files of its own (commands, or links) is listed with
 * `own-files` and stays set up only while some remain: deleting its folder
 * removes it. A tool with none (a skills-only tool that reads the shared
 * folder) has only the list to record it.
 */
export declare function isListedToolPresent(projectRoot: string, toolId: string, view?: FileView): boolean;
/**
 * Whether a linked tool's own folder still holds OpenSpec's links to the
 * shared copy, even ones that point nowhere now (`.agents/` deleted, or
 * gitignored in this clone), or what git checks a link out as without link
 * support (a small file holding its target). Either way the tool is set up,
 * and update rebuilds what the links need.
 */
export declare function hasSkillLinks(projectRoot: string, tool: AIToolOption, view?: FileView): boolean;
/**
 * Checks which skill files exist for a tool.
 */
export declare function getToolSkillStatus(projectRoot: string, toolId: string, view?: FileView): ToolSkillStatus;
/**
 * Checks whether a tool has at least one generated OpenSpec command file.
 */
export declare function toolHasAnyConfiguredCommand(projectPath: string, toolId: string, view?: FileView): boolean;
/**
 * Normalizes checkout artifacts that are not real content drift: a UTF-8 BOM and
 * CRLF line endings, which a Windows clone with `core.autocrlf` reintroduces on
 * every checkout of committed command files.
 */
export declare function normalizeCommandContent(content: string): string;
/**
 * Gets the skill status for all tools with skillsDir configured.
 */
export declare function getToolStates(projectRoot: string): Map<string, ToolSkillStatus>;
/**
 * Extracts the generatedBy version from a skill file's YAML frontmatter.
 * Returns null if the field is not found or the file doesn't exist.
 */
export declare function extractGeneratedByVersion(skillFilePath: string, view?: FileView): string | null;
/**
 * Gets version status for a tool by reading its skill files. Command files
 * never make a tool current: OpenSpec 2.0 installs skills only.
 */
export declare function getToolVersionStatus(projectRoot: string, toolId: string, currentVersion: string, options?: {
    workflows?: readonly string[];
    /** The tree to read; the disk unless an update is planning. */
    view?: FileView;
}): ToolVersionStatus;
/**
 * Gets all configured tools in the project (configured via skills or commands).
 */
export declare function getConfiguredTools(projectRoot: string, view?: FileView): string[];
/**
 * Gets version status for all configured tools.
 */
export declare function getAllToolVersionStatus(projectRoot: string, currentVersion: string): ToolVersionStatus[];
//# sourceMappingURL=tool-detection.d.ts.map