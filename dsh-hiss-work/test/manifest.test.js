import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const shipped = (relative) => new URL(`../${relative}`, import.meta.url);

/**
 * Harness packages the running installation supplies at runtime. Carrying our own copy
 * into a profile shadows the installation's collection with a different generation: the
 * plugin tree fails to link and the whole boot aborts (see AGENTS.md §3.4). Every feature
 * that imports a host package imports one of these, so all of them are the plugin's peers.
 */
const HOST_PROVIDED = [
	"@deepseek-ai/dsh-bash-sandbox",
	"@deepseek-ai/dsh-llm",
	"@deepseek-ai/dsh-mcp-client",
	"@deepseek-ai/dsh-skill",
	"@deepseek-ai/dsh-tool-bash",
];

/** The DSH generations this plugin declares support for. */
const SUPPORTED_DSH = "^0.3.0-rc.1 || ^0.4.0-alpha.1";

/** The exact runtime generation this repo installs and tests against. */
const RUNTIME_GENERATION = "0.4.0-alpha.1";

/** The former feature rows, whose subpath exports are gone with the single row. */
const RETIRED_FEATURES = ["gitbash", "ponytail", "extend", "workflow", "superpowers", "openspec", "project-mcp", "init", "fix"];

test("the package is published as dsh-hiss-work", () => {
	assert.equal(manifest.name, "dsh-hiss-work");
	assert.equal(manifest.version, "1.0.0");
	assert.match(manifest.repository?.directory ?? "", /dsh-hiss-work$/u, "the repository directory follows the package name");
});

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

test("the pinned CodeGraph package is the only third-party runtime dependency", () => {
	assert.deepEqual(Object.keys(manifest.dependencies ?? {}), ["@colbymchenry/codegraph"]);
	assert.equal(manifest.dependencies["@colbymchenry/codegraph"], "1.6.7", "the CodeGraph version stays pinned");
	assert.equal(manifest.dependencies?.["@fission-ai/openspec"], undefined, "the OpenSpec CLI is first-party code");
});

test("peer ranges declare the compatible floor and devDependencies pin the exact generation", () => {
	for (const name of HOST_PROVIDED) {
		assert.equal(
			manifest.peerDependencies[name],
			SUPPORTED_DSH,
			`${name} must declare every DSH generation this plugin supports`,
		);
		assert.equal(
			manifest.devDependencies[name],
			RUNTIME_GENERATION,
			`${name} must pin the exact version this repo installs and tests against`,
		);
	}
});

test("the manifest declares the host and Node generations it runs on", () => {
	assert.equal(manifest.engines?.dsh, SUPPORTED_DSH, "the host checks engines.dsh alone");
	assert.match(manifest.engines?.node ?? "", /24\.22\.3/u, "DSH requires Node 24.22.3+ in the 24.x line");
});

test("the display icon is exported for the single row", () => {
	assert.equal(manifest.exports?.["./icon"], "./icon.svg");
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
	for (const entry of ["bin/", "lib/", "locale/", "upstream/", "upstream.lock.json", "THIRD_PARTY_NOTICES.md", "cordis.patch.yml", "README.md", "CHANGELOG.md", "LICENSE"]) {
		assert.ok(manifest.files.includes(entry), `files must ship ${entry}`);
	}
});

test("no vendored third-party CLI tree is shipped", () => {
	assert.ok(!manifest.files.includes("vendor/"), "the hiss-cli CLI is first-party code under bin/ and lib/hiss-cli/");
});

test("the browser half is declared for the web platform", () => {
	assert.equal(manifest.dsh?.client?.platform, "web");
	assert.equal(manifest.exports?.["./client"], "./lib/client.js", "the client module system serves the exported browser half");
	assert.deepEqual(manifest.dsh?.client?.inject, ["@deepseek-ai/dsh-api-remotes", "@deepseek-ai/dsh-client-modules"]);
});

test("the main entry is the only runtime export", () => {
	assert.equal(manifest.main, "./lib/index.js");
	assert.equal(manifest.exports?.["."], "./lib/index.js", "the single row mounts the package's main entry");
	assert.ok(existsSync(shipped("lib/index.js")), "the main entry must exist");
	assert.equal(manifest.exports?.["./package.json"], "./package.json");
	assert.equal(manifest.exports?.["./locale/*.json"], "./locale/*.json");
});

test("the retired feature subpaths stay removed", () => {
	for (const feature of RETIRED_FEATURES) {
		assert.equal(manifest.exports?.[`./${feature}`], undefined, `./${feature} was a feature row export`);
		assert.equal(manifest.exports?.[`./${feature}/icon`], undefined, `./${feature}/icon was a feature row icon`);
	}
});

test("the first-party hiss-cli and hiss-check CLI entries are shipped", () => {
	assert.equal(manifest.bin?.["hiss-cli"], "./bin/hiss-cli.js");
	assert.equal(manifest.bin?.["hiss-check"], "./bin/hiss-check.js");
	assert.equal(manifest.bin?.openspec, undefined, "the old bin key is gone");
	assert.ok(existsSync(shipped("bin/hiss-cli.js")), "the hiss-cli entry must exist");
	assert.ok(existsSync(shipped("bin/hiss-check.js")), "the hiss-check entry must exist");
	assert.ok(manifest.files.includes("bin/"), "the CLI entries must be in the packed file list");
});
