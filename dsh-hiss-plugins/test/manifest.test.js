import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const shipped = (relative) => new URL(`../${relative}`, import.meta.url);

/**
 * Harness packages the running installation supplies at runtime. Carrying our own copy
 * into a profile shadows the installation's collection with a different generation: the
 * plugin tree fails to link and the whole boot aborts (see AGENTS.md §3.4). Every feature
 * that imports a host package imports one of these, so all four are the bundle's peers.
 */
const HOST_PROVIDED = [
	"@deepseek-ai/dsh-bash-sandbox",
	"@deepseek-ai/dsh-llm",
	"@deepseek-ai/dsh-skill",
	"@deepseek-ai/dsh-tool-bash",
];

/** The runtime generation this bundle is built and tested against. */
const RUNTIME_GENERATION = "0.3.0-rc.1";

/** The four features, each exported as a subpath and mounted by the bundle patch. */
const FEATURES = ["gitbash", "workflow", "ponytail", "extend"];

test("harness packages are host-provided peers, never bundled dependencies", () => {
	const dependencies = Object.keys(manifest.dependencies ?? {});
	assert.deepEqual(
		dependencies.filter((name) => name.startsWith("@deepseek-ai/")),
		[],
		"a bundled harness package shadows the installation's copy and aborts the whole boot",
	);
	for (const name of HOST_PROVIDED) {
		assert.ok(manifest.peerDependencies?.[name], `${name} must be declared as a peerDependency`);
		assert.ok(manifest.devDependencies?.[name], `${name} must be a devDependency so this repo's own install resolves it`);
	}
});

test("peer ranges declare the compatible floor and devDependencies pin the exact generation", () => {
	for (const name of HOST_PROVIDED) {
		assert.equal(
			manifest.peerDependencies[name],
			`^${RUNTIME_GENERATION}`,
			`${name} must declare the generation this bundle is built against as its floor`,
		);
		assert.equal(
			manifest.devDependencies[name],
			RUNTIME_GENERATION,
			`${name} must pin the exact version this repo installs and tests against`,
		);
	}
});

test("the manifest declares the host and Node generations it runs on", () => {
	assert.equal(manifest.engines?.dsh, `^${RUNTIME_GENERATION}`, "the host checks engines.dsh alone");
	assert.match(manifest.engines?.node ?? "", /24\.22\.3/u, "DSH requires Node 24.22.3+ in the 24.x line");
});

test("the display icon is exported for the bundle and every row", () => {
	assert.equal(manifest.exports?.["./icon"], "./icon.svg");
	for (const feature of FEATURES) {
		assert.equal(manifest.exports?.[`./${feature}/icon`], "./icon.svg", `the ${feature} row resolves its own <specifier>/icon`);
	}
	assert.ok(manifest.files.includes("icon.svg"), "the icon must be in the packed file list");
	assert.ok(existsSync(shipped("icon.svg")), "the exported icon must exist");
});

test("the icon is a self-contained 36x36 SVG within the display limits", () => {
	const svg = readFileSync(shipped("icon.svg"), "utf8");
	assert.match(svg, /^<svg[^>]*viewBox="0 0 36 36"/u);
	assert.doesNotMatch(svg, /<script|<foreignObject|<image|<style/u, "the icon must stay self-contained");
	assert.ok(Buffer.byteLength(svg) < 256 * 1024, "icons are limited to 256 KiB");
});

test("the bundle patch is declared and shipped", () => {
	// A mismatch here is silent: the profile loads a layer that names a package nothing
	// resolves, and the plugin simply never activates.
	assert.equal(manifest.dsh?.bundle?.patch, "./cordis.patch.yml");
	assert.ok(existsSync(shipped("cordis.patch.yml")), "the declared patch must exist");
	for (const entry of ["lib/", "locale/", "vendor/", "upstream.lock.json", "THIRD_PARTY_NOTICES.md", "cordis.patch.yml", "README.md", "LICENSE"]) {
		assert.ok(manifest.files.includes(entry), `files must ship ${entry}`);
	}
});

test("the browser half is declared for the web platform", () => {
	assert.equal(manifest.dsh?.client?.platform, "web");
	assert.equal(manifest.exports?.["./client"], "./lib/client.js", "the client module system serves the exported browser half");
	assert.deepEqual(manifest.dsh?.client?.inject, ["@deepseek-ai/dsh-api-remotes", "@deepseek-ai/dsh-client-modules"]);
});

test("every feature subpath is exported and resolves to an existing file", () => {
	assert.equal(manifest.exports?.["."], "./lib/index.js", "the carrier row must stay the package's main entry");
	assert.ok(existsSync(shipped("lib/index.js")), "the carrier row's module must exist");
	for (const feature of FEATURES) {
		const subpath = `./${feature}`;
		const target = manifest.exports?.[subpath];
		assert.equal(target, `./lib/${feature}/index.js`, `${subpath} must be exported`);
		assert.ok(existsSync(shipped(target)), `${subpath} must resolve to an existing file`);
	}
});

test("the retired init and fix subpaths stay removed", () => {
	assert.equal(manifest.exports?.["./init"], undefined, "the init feature was merged into ./extend");
	assert.equal(manifest.exports?.["./fix"], undefined, "the fix feature was merged into ./extend");
});

test("the two old planning rows are replaced by the single workflow export", () => {
	assert.equal(manifest.version, "6.0.0");
	assert.equal(manifest.exports?.["./workflow"], "./lib/workflow/index.js");
	for (const retired of ["superpowers", "openspec"]) {
		assert.equal(manifest.exports?.[`./${retired}`], undefined);
		assert.equal(manifest.exports?.[`./${retired}/icon`], undefined);
	}
});

test("the retired project-mcp feature and its host dependency stay removed", () => {
	assert.equal(manifest.exports?.["./project-mcp"], undefined);
	assert.equal(manifest.exports?.["./project-mcp/icon"], undefined);
	assert.equal(manifest.peerDependencies?.["@deepseek-ai/dsh-mcp-client"], undefined);
	assert.equal(manifest.devDependencies?.["@deepseek-ai/dsh-mcp-client"], undefined);
});
