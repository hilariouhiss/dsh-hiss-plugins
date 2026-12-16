export declare function findUnsafeKeySegment(keys: string[]): string | undefined;
/**
 * True when a dot-notation key path contains a prototype-reaching segment.
 * Callers that bypass key validation (e.g. --allow-unknown) still must not bypass this.
 */
export declare function hasUnsafeKeySegment(path: string): boolean;
/**
 * Get a nested value from an object using dot notation.
 *
 * @param obj - The object to access
 * @param path - Dot-separated path (e.g., "featureFlags.someFlag")
 * @returns The value at the path, or undefined if not found
 */
export declare function getNestedValue(obj: Record<string, unknown>, path: string): unknown;
/**
 * Format a value for YAML-like display.
 *
 * @param value - The value to format
 * @param indent - Current indentation level
 * @returns Formatted string
 */
export declare function formatValueYaml(value: unknown, indent?: number): string;
//# sourceMappingURL=config-values.d.ts.map