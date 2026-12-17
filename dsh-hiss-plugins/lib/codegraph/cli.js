/**
 * Resolve and invoke the CodeGraph runtime shipped as a direct plugin
 * dependency. This module never reads `PATH`, never calls a globally installed
 * `codegraph`, and never uses CodeGraph's network self-heal path.
 * @module dsh-hiss-plugins/codegraph/cli
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const PACKAGE_NAME = "@colbymchenry/codegraph";

function quote(value) {
	const text = String(value);
	if (/^[A-Za-z0-9_./:=+-]+$/u.test(text)) return text;
	return "\"" + text.replaceAll("\"", "\\\"") + "\"";
}

/**
 * Resolve the bundled CodeGraph executable and its runtime arguments.
 * @param {{ platform?: string, arch?: string }} [options] platform override for tests.
 * @returns {{ version: string, packageRoot: string, platformRoot: string, platformPackage: string, command: string, args: string[] }} resolved executable.
 */
export function bundledCodegraph(options = {}) {
	const platform = options.platform ?? process.platform;
	const arch = options.arch ?? process.arch;
	const fromPlugin = createRequire(import.meta.url);
	let packagePath;
	try {
		packagePath = fromPlugin.resolve(`${PACKAGE_NAME}/package.json`);
	} catch (error) {
		throw new Error(`Bundled CodeGraph package ${PACKAGE_NAME} is not installed; reinstall dsh-hiss-plugins.`, { cause: error });
	}
	const packageRoot = dirname(packagePath);
	const version = JSON.parse(readFileSync(packagePath, "utf8")).version;
	const platformPackage = `${PACKAGE_NAME}-${platform}-${arch}`;
	const fromCodegraph = createRequire(packagePath);
	let platformJson;
	try {
		platformJson = fromCodegraph.resolve(`${platformPackage}/package.json`);
	} catch (error) {
		throw new Error(`CodeGraph platform package ${platformPackage} is not installed for ${platform}-${arch}; reinstall dsh-hiss-plugins without skipping optional dependencies.`, { cause: error });
	}
	const platformRoot = dirname(platformJson);
	if (platform === "win32") {
		const command = join(platformRoot, "node.exe");
		const entry = join(platformRoot, "lib", "dist", "bin", "codegraph.js");
		if (!existsSync(command) || !existsSync(entry)) {
			throw new Error(`CodeGraph platform package ${platformPackage} is missing its bundled runtime files under ${platformRoot}.`);
		}
		return {
			version,
			packageRoot,
			platformRoot,
			platformPackage,
			command,
			args: ["--liftoff-only", "--disable-warning=ExperimentalWarning", "--max-semi-space-size=16", entry],
		};
	}
	const command = join(platformRoot, "bin", "codegraph");
	if (!existsSync(command)) {
		throw new Error(`CodeGraph platform package ${platformPackage} is missing its launcher under ${platformRoot}.`);
	}
	return { version, packageRoot, platformRoot, platformPackage, command, args: [] };
}

/**
 * A shell-ready command line for the bundled CodeGraph executable.
 * @param {string[]} [args] arguments appended after the runtime prefix.
 * @returns {string} quoted command line.
 */
export function codegraphCommand(args = []) {
	const info = bundledCodegraph();
	return [quote(info.command), ...info.args.map(quote), ...args.map(quote)].join(" ");
}
