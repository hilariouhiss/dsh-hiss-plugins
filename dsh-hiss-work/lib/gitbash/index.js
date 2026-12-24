import { SandboxBashExecutor } from "@deepseek-ai/dsh-bash-sandbox";
import * as BashTool from "@deepseek-ai/dsh-tool-bash";
import { createGitBashExecutor } from "./gitbash-executor.js";
import { resolveGitBash } from "./resolve.js";

/**
 * The bundle's Git Bash feature: this machine's Git Bash as a first-class shell
 * on Windows, mounted from the single plugin entry.
 *
 * A composition root rather than an executor. Since the bundle has one top-level
 * row, there is no patch-level `isolate`; this module creates the child realm
 * at runtime with `ctx.isolate("shell").isolate("settings")` and mounts both
 * halves into it:
 *
 * 1. `createGitBashExecutor(SandboxBashExecutor)` registers `ctx.shell` — DSH's own
 *    sandbox-consuming bash executor, running the resolved `bash.exe` instead of PATH's
 *    `bash` (the WSL launcher on Windows) and reporting MSYS2's startup failure as a
 *    sandbox denial. It inherits `dsh-bash-sandbox` → `dsh-bash-local`; earlier host
 *    generations registered a shared `shell` settings namespace there, so the realm still
 *    isolates `settings` to stay collision-free if that registration returns. The
 *    executor registers nothing itself.
 * 2. `tool-bash` sits next to its provider, which is the only place it resolves this
 *    realm's executor. Left outside the realm it would silently resolve the host's pwsh
 *    executor and the `bash` tool would run PowerShell.
 *
 * The realm is a child context, so the host's own `pwsh-sandbox` row keeps providing
 * the root `shell` and every pre-existing row and preset resolves exactly as before.
 * Nothing is created or mounted on other platforms or when Git Bash cannot be resolved.
 *
 * @module dsh-hiss-work/gitbash
 */
const GitBashExecutor = createGitBashExecutor(SandboxBashExecutor);

/**
 * Mount the executor and its consumer into the plugin's own shell realm, only on
 * Windows and only after Git Bash resolves.
 * @param {object} ctx - the plugin row's context.
 * @returns {void}
 */
export function mountGitBash(ctx) {
	if (process.platform !== "win32") return;
	try {
		resolveGitBash();
	} catch (error) {
		ctx.logger?.warn?.(`dsh-hiss-work: Git Bash is unavailable, so the bash realm stays inactive: ${error instanceof Error ? error.message : String(error)}`);
		return;
	}
	const realm = ctx.isolate("shell").isolate("settings");
	realm.plugin(GitBashExecutor);
	realm.plugin(BashTool);
}
