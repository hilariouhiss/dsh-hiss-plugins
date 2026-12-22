import { applySetup } from "./setup/index.js";
import { registerWorkflowControl } from "./workflow/control.js";
import { applyCodegraph } from "./codegraph/index.js";
import { applySubagentDefaults } from "./subagents/index.js";

/**
 * The bundle's carrier row.
 *
 * It exists because the client module system only serves a package's browser half
 * (`lib/client.js`, the Plugins-page tab and the bundle settings page) when that
 * package holds a Loader row. It also owns the bundle-level behavior: the
 * plugin-owned global/project rules (store + system-prompt sections), the
 * automatic OpenSpec and CodeGraph initialization, and the settings routes the
 * browser half edits.
 *
 * @module dsh-hiss-plugins
 */
export const name = "dsh-hiss-plugins";
export const inject = [];

/**
 * Mount the bundle's shared behavior.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context.
 */
export function apply(ctx) {
	applySetup(ctx);
	applySubagentDefaults(ctx);
	registerWorkflowControl(ctx);
	applyCodegraph(ctx);
}
