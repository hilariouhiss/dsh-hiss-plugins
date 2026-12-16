export { OPENSPEC_DIR_NAME } from './project-dir.js';
export declare const OPENSPEC_SKILL_NAMES: readonly ["openspec-explore", "openspec-new-change", "openspec-continue-change", "openspec-apply-change", "openspec-update-change", "openspec-ff-change", "openspec-sync-specs", "openspec-archive-change", "openspec-bulk-archive-change", "openspec-verify-change", "openspec-onboard", "openspec-propose", "openspec"];
export declare const OPENSPEC_MARKERS: {
    start: string;
    end: string;
};
export interface OpenSpecConfig {
    aiTools: string[];
}
export interface AIToolOption {
    name: string;
    value: string;
    available: boolean;
    successLabel?: string;
    skillsDir?: string;
    legacySkillsDirs?: string[];
    globalSkillsDir?: string;
    detectionPaths?: string[];
    searchAliases?: string[];
    setupNote?: string;
    requiresIdeRestart?: boolean;
}
/** A tool OpenSpec no longer supports (src/core/retired-tools.ts cleans up after it). */
export interface RetiredTool {
    /** The id earlier releases accepted in `--tools`. */
    id: string;
    name: string;
    /** The project folder earlier releases wrote into. */
    folder: string;
    /** Why it is retired, completing "… is no longer supported: <reason>". */
    reason: string;
    /** The `--tools` id to use instead. */
    successor: string;
    /** That tool's name. */
    successorName: string;
}
export declare const RETIRED_TOOLS: readonly RetiredTool[];
export declare function findRetiredTool(toolId: string): RetiredTool | undefined;
/** The line `init --tools <retired id>` fails with. */
export declare function formatRetiredToolError(tool: RetiredTool): string;
export declare function installerAgent(toolId: string): import("skills").AgentInfo;
export declare const AI_TOOLS: AIToolOption[];
export declare const SKILL_LINKED_TOOL_IDS: ReadonlySet<string>;
/** Some regional agent variants read exactly the same project folder. */
export declare const agentsByProjectFolder: Map<string, string[]>;
/**
 * The vendor-neutral target every assistant that is not listed above can use.
 * Named wherever a tool lookup comes up empty, so "my tool isn't here" is never
 * a dead end (#653).
 */
export declare const UNIVERSAL_TOOL_ID = "agents";
/** The universal target's entry, or undefined if it was removed from AI_TOOLS. */
export declare function getUniversalTool(): AIToolOption | undefined;
/**
 * One-line pointer at the universal target for non-interactive errors, the
 * scripted counterpart of the picker's empty-search hint. Undefined when the
 * target is not among the tools on offer, so the hint never names a choice the
 * caller cannot make.
 */
export declare function universalToolFallbackHint(offeredToolIds: string[]): string | undefined;
/**
 * Retired tool ids that still resolve, so a rebrand does not break scripted
 * `--tools` invocations. Windsurf was rebranded to Devin Desktop on
 * 2026-06-02 and its config directory moved from `.windsurf/` to `.devin/`;
 * `--tools windsurf` therefore configures `devin`.
 */
export declare const TOOL_ID_ALIASES: Record<string, string>;
/**
 * Resolves a tool id through TOOL_ID_ALIASES, leaving current ids untouched.
 */
export declare function resolveToolIdAlias(toolId: string): string;
//# sourceMappingURL=config.d.ts.map