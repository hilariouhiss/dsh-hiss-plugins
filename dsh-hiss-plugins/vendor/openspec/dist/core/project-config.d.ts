import { type Document, type Pair } from 'yaml';
import { z } from 'zod';
export declare const OPERATION_IDS: readonly ["apply", "archive"];
export type OperationId = (typeof OPERATION_IDS)[number];
export interface OperationConfig {
    guidance?: string[];
}
export type OperationsConfig = Partial<Record<OperationId, OperationConfig>>;
/**
 * Zod schema for project configuration.
 *
 * Purpose:
 * 1. Documentation - clearly defines the config file structure
 * 2. Type safety - TypeScript infers ProjectConfig type from schema
 * 3. Runtime validation - uses safeParse() for resilient field-by-field validation
 *
 * Why Zod over manual validation:
 * - Helps understand OpenSpec's data interfaces at a glance
 * - Single source of truth for type and validation
 * - Consistent with other OpenSpec schemas
 */
export declare const ProjectConfigSchema: z.ZodObject<{
    schema: z.ZodString;
    context: z.ZodOptional<z.ZodString>;
    rules: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>>;
    operations: z.ZodOptional<z.ZodObject<{
        apply: z.ZodOptional<z.ZodObject<{
            guidance: z.ZodOptional<z.ZodArray<z.ZodString>>;
        }, z.core.$strip>>;
        archive: z.ZodOptional<z.ZodObject<{
            guidance: z.ZodOptional<z.ZodArray<z.ZodString>>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
    store: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodObject<{
        id: z.ZodString;
        checkout: z.ZodOptional<z.ZodEnum<{
            shared: "shared";
            dedicated: "dedicated";
        }>>;
    }, z.core.$strict>]>>;
    githubCopilot: z.ZodOptional<z.ZodObject<{
        cloudAgent: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>>;
    skillsScope: z.ZodOptional<z.ZodEnum<{
        global: "global";
        project: "project";
    }>>;
}, z.core.$strip>;
/** Normalized in-memory shape of a referenced store declaration. */
export interface DeclarationEntry {
    id: string;
    /** Clone source rendered into onboarding fixes. */
    remote?: string;
}
export type ProjectConfig = z.infer<typeof ProjectConfigSchema> & {
    references?: DeclarationEntry[];
};
export interface OperationInputs {
    context?: string;
    operationGuidance?: string[];
}
export declare function loadOperationInputs(projectConfig: ProjectConfig | null, operationId: OperationId): OperationInputs;
/** The top-level `lifecycle` entries of a parsed config, in file order. */
export declare function topLevelLifecyclePairs(doc: Document): Pair[];
/**
 * Parse openspec/config.yaml like `yaml.parse`, without the `lifecycle:` block.
 * Lifecycle config has its own strict reader (src/core/lifecycle.ts) that
 * reports problems inside it, such as duplicate keys, broken aliases, or a
 * repeated `lifecycle:` key, so none of those can block or drop the rest of
 * the config. Errors outside `lifecycle:` still throw.
 */
export declare function parseConfigYaml(content: string): any;
export declare const MAX_CONTEXT_SIZE: number;
type Warn = (message: string) => void;
/** Settings that a project's config.yaml and a preset can both have. */
export type Settings = Pick<ProjectConfig, 'context' | 'rules' | 'operations'> & {
    schema?: string;
};
/**
 * Parses the settings that config.yaml and presets share. Each field is
 * checked on its own: a bad value is left out with a warning.
 */
export declare function parseSettings(raw: Record<string, unknown>, warn: Warn): Settings;
/**
 * Read and parse openspec/config.yaml from project root.
 * Uses resilient parsing - validates each field independently using Zod safeParse.
 * Returns null if file doesn't exist.
 * Returns partial config if some fields are invalid (with warnings).
 *
 * Performance note (Jan 2025):
 * Benchmarks showed direct file reads are fast enough without caching:
 * - Typical config (1KB): ~0.5ms per read
 * - Large config (50KB): ~1.6ms per read
 * - Missing config: ~0.01ms per read
 * Config is read 1-2 times per command (schema resolution + instruction loading),
 * adding ~1-3ms total overhead. Caching would add complexity (mtime checks,
 * invalidation logic) for negligible benefit. Direct reads also ensure config
 * changes are reflected immediately without stale cache issues.
 *
 * @param projectRoot - The root directory of the project (where `openspec/` lives)
 * @returns Parsed config or null if file doesn't exist
 */
export declare function readProjectConfig(projectRoot: string): ProjectConfig | null;
/**
 * Warning-silent check for a config file that cannot be read or is not valid
 * YAML at all. `readProjectConfig` ignores such a file with a warning, so
 * `validate` uses this to fail instead and give CI a non-zero exit (#1892).
 */
export declare function readConfigParseError(projectRoot: string): {
    kind: 'read' | 'parse';
    filePath: string;
    message: string;
} | null;
/**
 * Validate artifact IDs in rules against the artifacts of every available
 * schema. The `rules:` map is global, but each change can use a different
 * schema, so a key is only unknown when it matches no artifact in ANY schema.
 * Returns warnings for keys that are unknown everywhere.
 *
 * @param rules - The rules object from config
 * @param validArtifactIds - Set of valid artifact IDs across all schemas
 * @returns Array of warning messages for unknown artifact IDs
 */
export declare function validateConfigRules(rules: Record<string, string[]>, validArtifactIds: Set<string>): string[];
/**
 * Suggest valid schema names when user provides invalid schema.
 * Uses fuzzy matching to find similar names.
 *
 * @param invalidSchemaName - The invalid schema name from config
 * @param availableSchemas - List of available schemas with their type (built-in or project-local)
 * @returns Error message with suggestions and available schemas
 */
export declare function suggestSchemas(invalidSchemaName: string, availableSchemas: {
    name: string;
    isBuiltIn: boolean;
}[]): string;
export type StoreCheckoutMode = 'shared' | 'dedicated';
export type StorePointerMalformed = 'unparseable' | 'non_string' | 'invalid_map';
export interface StorePointerRead {
    /** The declared store id, when present and valid. */
    value?: string;
    /** Set when the pointer cannot be trusted: the config file could not be
     * read as YAML, or the store key is present but is neither an id nor a
     * valid map. An empty or comments-only config is NOT malformed - it simply
     * has no pointer. */
    malformed?: StorePointerMalformed;
    /**
     * Which checkout of the declared store this project uses. `dedicated`
     * requires a binding for this project directory (see store/binding.ts).
     * Absent means `shared`: the globally registered checkout.
     */
    checkout?: StoreCheckoutMode;
    /** Absolute path of the config file actually read, or null when none exists. */
    filePath: string | null;
}
export type StoreDeclaration = {
    kind: 'ok';
    id: string;
    checkout?: StoreCheckoutMode;
} | {
    kind: 'non_string';
} | {
    kind: 'invalid_map';
};
/**
 * The two shapes of `store:`. A plain id means the registered checkout. The
 * map form keeps store settings under `store:`, and a CLI that predates it
 * refuses the map instead of quietly using the shared checkout. Strict: an
 * unknown key or value is an error, never a default.
 */
export declare function parseStoreDeclaration(value: unknown): StoreDeclaration;
/**
 * Warning-silent targeted read of the `store:` pointer. Used by root
 * resolution (which must not re-emit the resilient parser's field
 * warnings) and by `openspec init`'s pointer guard. Unlike
 * `readProjectConfig`, a malformed value is REPORTED, not dropped —
 * a dropped pointer would silently flip where work lands.
 */
export declare function readStorePointer(projectRoot: string): StorePointerRead;
/** Shared .yaml/.yml probe used by readProjectConfig and readStorePointer. */
export declare function resolveConfigFilePath(projectRoot: string): string | null;
/** Human rendering of a malformed pointer reason, shared by every surface. */
export declare function storePointerProblem(reason: StorePointerMalformed): string;
/** The edit that repairs a malformed pointer, shared by every surface. */
export declare function storePointerFix(reason: StorePointerMalformed, filePath: string): string;
export interface OpenSpecDirClassification {
    /**
     * True when openspec/specs or openspec/changes exists as a directory
     * that is not itself a store root.
     */
    hasPlanningShape: boolean;
    pointer: StorePointerRead;
}
/**
 * One classification for "real root vs config-only pointer dir", shared
 * by root resolution and the init pointer guard so they can never
 * disagree (slice 3.2).
 *
 * A specs/ or changes/ directory carrying store metadata is a store at
 * the recommended `~/openspec/<id>` layout whose id is `specs` or
 * `changes`, not planning content of the directory above it. Counting it
 * would make $HOME the phantom root the qualifying walk exists to prevent.
 */
export declare function classifyOpenSpecDir(projectRoot: string): OpenSpecDirClassification;
export {};
//# sourceMappingURL=project-config.d.ts.map