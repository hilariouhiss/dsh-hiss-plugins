/**
 * Error type and supported-command usage for the first-party hiss-cli.
 * @module dsh-hiss-work/hiss-cli/errors
 */

/** The fixed command surface. */
export const SUPPORTED_COMMANDS = [
	"init [path]",
	"context",
	"list [--specs]",
	"show <item> [--type change|spec] [--no-scenarios]",
	"status --change <name>",
	"instructions <artifact|create|apply|archive> [--change <name>]",
	"new change <name>",
	"validate [item] [--all] [--specs] [--strict]",
	"archive <name>",
	"sync specs [--change <name>]",
	"version",
];

export const USAGE = [
	"Usage: hiss-cli <command> [options]",
	"",
	"Commands:",
	...SUPPORTED_COMMANDS.map((command) => `  ${command}`),
	"",
	"Every command accepts --json for machine-readable output.",
].join("\n");

/** Error carrying a stable code and a recovery hint. */
export class HissCliError extends Error {
	/**
	 * @param {string} code machine-readable error code.
	 * @param {string} message human-readable explanation.
	 * @param {string} [recovery] what the caller can do next.
	 */
	constructor(code, message, recovery = "Run `hiss-cli --help` to see the supported commands.") {
		super(message);
		this.name = "HissCliError";
		this.code = code;
		this.recovery = recovery;
	}

	/** The wire shape for errors. */
	toJSON() {
		return { ok: false, error: { code: this.code, message: this.message, recovery: this.recovery } };
	}
}

/** Build a usage error naming the supported commands. */
export function usageError(message) {
	return new HissCliError("usage_error", message, USAGE);
}
