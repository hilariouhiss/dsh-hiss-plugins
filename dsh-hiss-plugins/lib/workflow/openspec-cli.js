/**
 * The one resolution point for the OpenSpec CLI shipped with this package.
 * Nothing here looks at PATH or imports the vendored CLI into the host process.
 * @module dsh-hiss-plugins/workflow/openspec-cli
 */
import { fileURLToPath } from "node:url";

/** Absolute path to the pinned CLI entry inside the package. */
export function bundledOpenspec() {
	return fileURLToPath(new URL("../../vendor/openspec/bin/openspec.js", import.meta.url));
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
export function openspecCommand(args = []) {
	const portable = (value) => String(value).replaceAll("\\", "/");
	return [quote(portable(process.execPath)), quote(portable(bundledOpenspec())), ...args.map(quote)].join(" ");
}
