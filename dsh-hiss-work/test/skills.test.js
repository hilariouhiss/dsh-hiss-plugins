import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { UPSTREAM_SKILLS, workflowSkills } from "../lib/workflow/skills.js";
import { OPENSPEC_SKILL_NAMES, bundledOpenspecSkills } from "../lib/workflow/openspec-skills.js";
import { PONYTAIL_SKILL_NAMES, ponytailSkills } from "../lib/ponytail/skills.js";
import { parseSkillFile } from "../lib/skill-file.js";

const pkg = fileURLToPath(new URL("../", import.meta.url));
const skillsRoot = join(pkg, "lib", "skills");
const upstreamRoot = join(pkg, "upstream");
const FAKE_CLI = "C:/fake/node.exe C:/fake/dsh-hiss-work/bin/openspec.js";

/** Normalize a filesystem path for comparison. */
function norm(path) {
	return resolve(path).split(sep).join("/");
}

/** List every file under a directory. */
function walk(directory, out = []) {
	if (!existsSync(directory)) return out;
	for (const entry of readdirSync(directory, { withFileTypes: true })) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) walk(path, out);
		else if (entry.isFile()) out.push(path);
	}
	return out;
}

/** List skill directory names under a source root. */
function skillDirs(root) {
	if (!existsSync(root)) return [];
	return readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

/** Read every text file under the derived skills tree as [relativePath, text]. */
function derivedTexts() {
	return walk(skillsRoot)
		.filter((file) => /\.(?:md|js|mjs|sh|ts|dot)$/u.test(file))
		.map((file) => [relative(skillsRoot, file).split(sep).join("/"), readFileSync(file, "utf8")]);
}

const registered = workflowSkills(FAKE_CLI);
const ponytailRegistered = ponytailSkills();
const openspecRegistered = bundledOpenspecSkills(FAKE_CLI);

test("registered skills resolve to first-party files, never upstream baselines", () => {
	const names = new Set();
	for (const skill of [...registered, ...ponytailRegistered]) {
		assert.equal(names.has(skill.name), false, `duplicate registered skill ${skill.name}`);
		names.add(skill.name);
		if (skill.path !== undefined) {
			assert.equal(norm(skill.path).includes("/upstream/"), false, `${skill.name} resolves under upstream/`);
			assert.equal(norm(skill.path).startsWith(norm(skillsRoot) + "/"), true, `${skill.name} does not resolve under lib/skills/`);
		}
		if (skill.resourceBase !== undefined) {
			assert.equal(skill.resourceBase.kind, "directory", skill.name);
			assert.equal(norm(skill.resourceBase.path).includes("/upstream/"), false, `${skill.name} resource base is a baseline`);
			assert.equal(norm(skill.resourceBase.path), norm(dirname(skill.path)), skill.name);
		}
	}
	for (const name of UPSTREAM_SKILLS) {
		const skill = registered.find((entry) => entry.name === name);
		assert.equal(skill?.source, "upstream-superpowers", name);
		assert.equal(norm(skill.path), norm(join(skillsRoot, name, "SKILL.md")), name);
	}
	for (const name of OPENSPEC_SKILL_NAMES) {
		const skill = registered.find((entry) => entry.name === name);
		assert.equal(skill?.source, "bundled-openspec", name);
		assert.equal(norm(skill.path), norm(join(skillsRoot, name, "SKILL.md")), name);
	}
	for (const name of PONYTAIL_SKILL_NAMES) {
		const skill = ponytailRegistered.find((entry) => entry.name === name);
		assert.equal(skill?.source, "bundled-ponytail", name);
		assert.equal(norm(skill.path), norm(join(skillsRoot, name, "SKILL.md")), name);
	}
	for (const skill of registered.filter((entry) => entry.source === "plugin")) {
		assert.equal(skill.path, undefined, `${skill.name} is plugin-authored, not a derived file`);
	}
	assert.equal(openspecRegistered.length, OPENSPEC_SKILL_NAMES.length);
	assert.equal(ponytailRegistered.length, PONYTAIL_SKILL_NAMES.length);
});

test("every derived skill keeps its upstream name and parses", () => {
	const sources = [
		["superpowers", UPSTREAM_SKILLS],
		["ponytail", PONYTAIL_SKILL_NAMES],
		["openspec", OPENSPEC_SKILL_NAMES],
	];
	const expected = new Set();
	for (const [source, names] of sources) {
		const baselines = skillDirs(join(upstreamRoot, source));
		assert.deepEqual(baselines, [...names].sort(), `${source} baselines match exported names`);
		for (const name of names) {
			expected.add(name);
			const baselinePath = join(upstreamRoot, source, name, "SKILL.md");
			const derivedPath = join(skillsRoot, name, "SKILL.md");
			assert.ok(existsSync(baselinePath), `missing baseline ${source}/${name}`);
			assert.ok(existsSync(derivedPath), `missing derived ${name}`);
			const baseline = parseSkillFile(baselinePath);
			const derived = parseSkillFile(derivedPath);
			assert.equal(baseline.name, name, `${source}/${name} baseline name`);
			assert.equal(derived.name, name, `${name} derived name`);
			assert.equal(derived.description.length > 0, true, `${name} derived description`);
			assert.equal(derived.content.length > 0, true, `${name} derived content`);
		}
	}
	const derivedDirs = skillDirs(skillsRoot);
	for (const name of derivedDirs) assert.ok(expected.has(name), `derived directory ${name} has no upstream source`);
	assert.deepEqual(derivedDirs, [...expected].sort());
});

test("derived skills follow the delta rule set", () => {
	const texts = derivedTexts();
	assert.ok(texts.length > 0, "lib/skills is empty");
	for (const [path, text] of texts) {
		assert.doesNotMatch(text, /\bsuperpowers:[a-z0-9-]+/iu, `${path} keeps a superpowers: reference`);
		assert.doesNotMatch(text, /docs\/superpowers/iu, `${path} keeps a docs/superpowers path`);
		assert.doesNotMatch(text, /(?:^|[^a-z])\.superpowers(?:\/|\b)/iu, `${path} keeps a .superpowers planning path`);
		assert.doesNotMatch(text, /~\/\.claude\/|\.agents\/skills|claude code/iu, `${path} keeps a third-party host skill directory`);
		assert.doesNotMatch(text, /\bmarketplace\b|\/plugin\b|\/reload-plugins\b|@anthropic-ai\/claude-code/iu, `${path} keeps a third-party marketplace or update step`);
		assert.doesNotMatch(text, /\b(?:npm|pnpm|yarn|bun)\s+(?:install|i|add|update|upgrade)\s+(?:-g\b|--global\b)/iu, `${path} tells the agent to install a global npm CLI`);
		assert.doesNotMatch(text, /\bbrew\s+(?:install|upgrade|update)\b/iu, `${path} tells the agent to install or upgrade a global CLI with brew`);
		assert.doesNotMatch(text, /\b(?:apt-get|apt|dnf|yum|apk|winget|choco|scoop|pipx)\s+(?:install|upgrade|add)\b/iu, `${path} tells the agent to install a system/global CLI`);
		assert.doesNotMatch(text, /\binstall\b[^\n]{0,40}\bopenspec\b[^\n]{0,20}\bcli\b/iu, `${path} tells the agent to install the OpenSpec CLI`);
		assert.doesNotMatch(text, /obra\/superpowers|~\/\.superpowers/iu, `${path} keeps Superpowers product identity`);
	}
	const diagnosis = readFileSync(join(skillsRoot, "diagnosing-superpowers", "SKILL.md"), "utf8");
	assert.match(diagnosis, /dsh-hiss-work/u, "diagnosing-superpowers names this plugin");
	assert.match(diagnosis, /hilariouhiss\/dsh-hiss-plugins/u, "diagnosing-superpowers names this repository");
	const ponytail = readFileSync(join(skillsRoot, "ponytail", "SKILL.md"), "utf8");
	assert.match(ponytail, /bundled with dsh-hiss-work/iu, "ponytail states it is bundled");
	assert.match(ponytail, /\/ponytail lite\|full\|ultra/u, "ponytail keeps level switching");
});

test("OpenSpec-derived skills reference only first-party CLI commands", () => {
	const allowedFirst = new Set(["init", "context", "list", "show", "status", "instructions", "new", "validate", "archive", "sync", "version"]);
	const texts = derivedTexts().filter(([path]) => OPENSPEC_SKILL_NAMES.some((name) => path === name || path.startsWith(`${name}/`)));
	assert.ok(texts.length > 0, "no OpenSpec-derived files found");
	for (const [path, text] of texts) {
		assert.doesNotMatch(text, /\bopsx\b/iu, `${path} keeps an opsx alias`);
		assert.doesNotMatch(text, /--store\b|--schema\b|--help\b/u, `${path} keeps an unimplemented CLI flag`);
		assert.doesNotMatch(text, /\b(?:stores?|worksets?|lifecycle|presets?|feedback|dashboards?|profiles?)\b/iu, `${path} keeps a removed feature branch`);
		assert.doesNotMatch(text, /skill is (?:installed|unavailable)/iu, `${path} keeps a skill-install condition`);
		assert.doesNotMatch(text, /(?:[A-Za-z]:[\\/]|\/(?:Users|home|usr|opt|Program Files)\/)[^\s`"']*openspec/iu, `${path} hardcodes an absolute CLI path`);
		assert.doesNotMatch(text, /bin\/openspec\.js/u, `${path} hardcodes the CLI entry path`);
		const commandPattern = /\bopenspec[ \t]+([a-z][a-z-]*)(?:[ \t]+([a-z][a-z-]*))?/gu;
		for (const match of text.matchAll(commandPattern)) {
			const [, first, second] = match;
			assert.ok(allowedFirst.has(first), `${path} names unsupported command openspec ${first}`);
			if (first === "new") assert.equal(second, "change", `${path} names unsupported command openspec new ${second}`);
			if (first === "sync") assert.equal(second, "specs", `${path} names unsupported command openspec sync ${second}`);
		}
	}
});

test("OpenSpec runtime registrations carry the generated CLI prefix, not derived files", () => {
	for (const skill of openspecRegistered) {
		assert.match(skill.content, /Plugin runtime note/u, skill.name);
		assert.ok(skill.content.includes(FAKE_CLI), `${skill.name} omits the CLI command prefix`);
		assert.match(skill.content, /replace the leading `openspec` with the command prefix/iu, skill.name);
		assert.equal(norm(skill.path), norm(join(skillsRoot, skill.name, "SKILL.md")), skill.name);
	}
	for (const [path, text] of derivedTexts().filter(([path]) => OPENSPEC_SKILL_NAMES.some((name) => path === name || path.startsWith(`${name}/`)))) {
		assert.equal(text.includes(FAKE_CLI), false, `${path} embeds the generated CLI prefix`);
		assert.doesNotMatch(text, /node_modules|dsh-hiss-work\/bin|DeepSeek Harness/u, `${path} embeds an installed path`);
	}
});
