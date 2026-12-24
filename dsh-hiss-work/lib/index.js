import { applySetup } from "./setup/index.js";
import { registerWorkflowControl } from "./workflow/control.js";
import { applyCodegraph } from "./codegraph/index.js";
import { applySubagentDefaults } from "./subagents/index.js";
import { mountWorkflow } from "./workflow/index.js";
import { mountPonytail } from "./ponytail/index.js";
import { mountExtend } from "./extend/index.js";
import { mountGitBash } from "./gitbash/index.js";
import { mountConventions } from "./conventions/index.js";
import { mountAgentsMd } from "./agents-md/index.js";

/**
 * The bundle's single always-on row.
 *
 * It is the package's main entry: the client module system serves the browser
 * half (`lib/client.js`, the settings page) when the package holds a Loader row,
 * and this row mounts every host feature. It declares no required injections:
 * each feature mounts through `ctx.inject` for the services it needs, so a
 * profile missing an optional service loses only that feature's contribution.
 *
 * @module dsh-hiss-work
 */
export const name = "dsh-hiss-work";
export const inject = [];

/**
 * Mount the bundle's features.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context.
 */
export function apply(ctx) {
	applySetup(ctx);
	applySubagentDefaults(ctx);
	applyCodegraph(ctx);
	mountWorkflow(ctx);
	mountPonytail(ctx);
	mountExtend(ctx);
	registerWorkflowControl(ctx);
	mountGitBash(ctx);
	mountConventions(ctx);
	mountAgentsMd(ctx);
}
