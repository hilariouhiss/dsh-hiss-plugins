import type { StorePathOptions } from './foundation.js';
export interface BindStoreCheckoutInput extends StorePathOptions {
    targetPath: string;
    cwd?: string;
}
export interface BindStoreCheckoutResult {
    store: string;
    project: string;
    path: string;
    binding: string;
    changed: boolean;
}
export declare function bindStoreCheckout(input: BindStoreCheckoutInput): Promise<BindStoreCheckoutResult>;
export interface UnbindStoreCheckoutResult {
    project: string;
    /** The checkout the removed binding named, when it could be read. */
    path: string | null;
    removed: boolean;
}
/**
 * Forgets the binding. Never deletes the checkout or anything in it. Works
 * whatever the config now says, so a project that went back to the shared
 * checkout can still clean up.
 */
export declare function unbindStoreCheckout(input?: {
    cwd?: string;
}): Promise<UnbindStoreCheckoutResult>;
//# sourceMappingURL=bind.d.ts.map