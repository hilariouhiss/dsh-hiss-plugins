/**
 * The router skill: the one place to start for anything OpenSpec. It answers
 * questions about where things stand and how OpenSpec works, hands a request
 * to the workflow skill that does it, and runs several of them in order. It
 * holds no workflow steps of its own. What it needs only sometimes lives in
 * its `references/` files.
 */
import type { SkillTemplate } from '../types.js';
export declare const ROUTER_SKILL_NAME = "openspec";
export declare function getRouterSkillTemplate(): SkillTemplate;
//# sourceMappingURL=router.d.ts.map