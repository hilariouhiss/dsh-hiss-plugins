import { resolveGitBash } from "./resolve.js";

/**
 * Build the Git Bash shell executor.
 *
 * The Windows runner chain (`dsh-sandbox-local`'s `windows-acl` rung) confines commands
 * with a write-restricted token. MSYS2 — the runtime inside Git Bash — creates a named
 * object while starting up and asks for write access with the *user's* SID, which a
 * write-restricted token never grants: `bash.exe` dies at DLL init with
 * `couldn't create signal pipe, Win32 error 5`. No plugin can repair that, so this
 * executor does not pretend otherwise. It reuses DSH's own sandbox-consuming executor
 * and adds two things:
 *
 * 1. the exact `bash.exe` to run, instead of PATH's `bash` (which on Windows is the WSL
 *    launcher), and
 * 2. the MSYS2 startup failure as a sandbox-denial signature, so the framework's own
 *    denial marker and one-shot escalation path report it instead of a mystery crash.
 *
 * The result is that all three permission modes keep their exact meaning: full access
 * runs Git Bash directly, and read-only/workspace-write refuse it the way they refuse any
 * other write the policy does not allow — with the approval-gated escalation as the
 * exit.
 *
 * @module dsh-hiss-plugins/gitbash/gitbash-executor
 */

/**
 * MSYS2's fatal startup line. The exit code alone is not a signature: `0xC0000142`
 * (`STATUS_DLL_INIT_FAILED`) is what every console-isolated or token-denied child
 * reports, so matching the text keeps unrelated crashes out of the denial surface.
 */
export const MSYS_STARTUP_SIGNATURE = "couldn't create signal pipe";

/**
 * Appended to a confined startup failure so the model and the operator read the cause
 * instead of a bare `[sandbox: file access denied]` next to an MSYS2 DLL-init line.
 */
export const CONFINED_STARTUP_NOTE =
	"dsh-gitbash: Git Bash cannot start inside the Windows file sandbox — MSYS2 needs a named object " +
	"that the sandbox's restricted token denies. This is expected in read-only/workspace-write: retry " +
	"with sandbox_permissions: danger-full-access, or run the session in danger-full-access.";

/**
 * Add the explanatory note to a settled run the sandbox denied for MSYS2's start-up
 * failure. Every other result — including full-access runs and ordinary policy denials —
 * passes through untouched, and the note is appended to stderr text only, leaving
 * `truncated` and spill paths as the subprocess service reported them.
 * @param {object} result - a settled {@link ShellRunResult}.
 * @returns {object} the same result, annotated when it is a confined MSYS2 startup failure.
 */
export function explainConfinedStartupFailure(result) {
	if (result.sandbox?.denied !== true) return result;
	if (!String(result.stderr?.text ?? "").includes(MSYS_STARTUP_SIGNATURE)) return result;
	const text = String(result.stderr.text);
	return {
		...result,
		stderr: { ...result.stderr, text: `${text.endsWith("\n") ? text : `${text}\n`}${CONFINED_STARTUP_NOTE}\n` },
	};
}


/**
 * Create the executor class from a sandbox-consuming base class.
 *
 * The base is a parameter rather than a static import so this module stays free of host
 * dependencies: `executor.js` wires the real `SandboxBashExecutor`, and tests drive the
 * same behavior through a fake base.
 * @param {typeof import("@deepseek-ai/dsh-bash-sandbox").SandboxBashExecutor} Base - the sandbox-consuming bash executor to extend.
 * @param {object} [options] - construction inputs.
 * @param {() => string} [options.resolveBash] - Git Bash resolver, injected for tests.
 * @param {NodeJS.Platform} [options.platform] - platform the row runs on, injected for tests.
 * @returns {typeof Base} a Service plugin registering as `ctx.shell`.
 */
export function createGitBashExecutor(Base, { resolveBash = resolveGitBash, platform = process.platform } = {}) {
	return class GitBashExecutor extends Base {
		static inject = [...(Base.inject ?? [])];
		/** Absolute `bash.exe` every command runs as. */
		bashPath;
		constructor(ctx, config) {
			super(ctx, config);
			if (platform !== "win32") throw new Error("dsh-gitbash: this row is Windows-only; the bundle patch disables it on other platforms");
			this.bashPath = resolveBash();
			ctx.logger.info(`dsh-gitbash: confined shell git bash = ${this.bashPath}`);
		}
		/**
		 * Wrap one command for the sandbox, replacing the inherited `bash` lookup with the
		 * resolved Git Bash path and teaching the shared classifier MSYS2's startup failure.
		 * The provider confines asynchronously and accepts the signal that cancels preparation,
		 * so the resolved argv is awaited before it is spread and the signal is forwarded.
		 * @param {string} command - shell source for the inner `bash -c`.
		 * @param {object} policy - resolved confined execution policy.
		 * @param {AbortSignal} [signal] - cancellation of confinement preparation.
		 * @returns {Promise<object>} the provider's exact argv and settlement-classification facts.
		 */
		async confine(command, policy, signal) {
			const confined = await this.ctx.sandbox.confine([this.bashPath, "-c", command], policy, signal);
			return {
				...confined,
				denialSignatures: [...(confined.denialSignatures ?? []), MSYS_STARTUP_SIGNATURE],
			};
		}
		/**
		 * The identity every unconfined run builds its argv from. Reporting the resolved
		 * `bash.exe` here keeps the base class in charge of argv shape: it no longer
		 * matters how many entries the host appends or how it prepares a spawn.
		 * @returns {{ dialect: string, executable: string }} the shell identity.
		 */
		get program() {
			return { dialect: "bash", executable: this.bashPath };
		}
		/**
		 * Annotate a denied MSYS2 startup failure on the settled outcome. The public entry is
		 * `execute()`, which resolves with the process handle before the command has run, so the
		 * annotation wraps `result()` — the one place the settled run and its sandbox facts are
		 * both available — rather than a settled return value.
		 * @param {object} spec - the resolved spec being spawned.
		 * @returns {Promise<object>} the live process handle.
		 */
		async execute(spec) {
			const handle = await super.execute(spec);
			const settled = handle.result.bind(handle);
			handle.result = () => settled().then(explainConfinedStartupFailure);
			return handle;
		}
	};
}
