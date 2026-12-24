/**
 * The one resolution point for the hiss-cli shipped with this package.
 * Nothing here looks at PATH or runs a third-party CLI.
 * @module dsh-hiss-work/workflow/hiss-cli
 */
import { fileURLToPath } from "node:url";

/** Absolute path to the first-party CLI entry inside the package. */
export function bundledHissCli() {
	return fileURLToPath(new URL("../../bin/hiss-cli.js", import.meta.url));
}

/** Quote one shell argument without interpolating anything into command syntax. */
function quote(value) {
	const text = String(value);
	if (/^[A-Za-z0-9_./:=+-]+$/u.test(text)) return text;
	return '"' + text.replaceAll('"', '\\"') + '"';
}

/**
 * A portable command line for a model or the configured shell. Callers pass
 * only fixed command names and flags here; user request text is model input,
 * never shell syntax.
 * @param {string[]} [args] fixed CLI arguments.
 * @returns {string} the command line.
 */
export function hissCliCommand(args = []) {
	const portable = (value) => String(value).replaceAll("\\", "/");
	return [quote(portable(process.execPath)), quote(portable(bundledHissCli())), ...args.map(quote)].join(" ");
}
