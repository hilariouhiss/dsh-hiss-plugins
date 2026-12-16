export interface LifecycleActionsOptions {
    at?: string;
    store?: string;
    storePath?: string;
    json?: boolean;
}
/**
 * `openspec lifecycle actions [--at <hook>]`: read-only lookup of the actions
 * configured for each hook. Runs nothing and launches no agent.
 */
export declare function lifecycleActionsCommand(options: LifecycleActionsOptions): Promise<void>;
//# sourceMappingURL=lifecycle.d.ts.map