import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { UPSTREAM_SKILLS, workflowSkills } from "../lib/workflow/skills.js";
import { HISS_SKILL_NAMES, bundledHissSkills } from "../lib/workflow/hiss-skills.js";
import { PONYTAIL_SKILL_NAMES, ponytailSkills } from "../lib/ponytail/skills.js";
import { parseSkillFile } from "../lib/skill-file.js";
import { upstreamSkillName } from "../../scripts/sync-upstream.mjs";

const pkg = fileURLToPath(new URL("../", import.meta.url));
const skillsRoot = join(pkg, "lib", "skills");
const upstreamRoot = join(pkg, "upstream");
const FAKE_CLI = "C:/fake/node.exe C:/fake/dsh-hiss-work/bin/hiss-cli.js";
const WRAPPER_NAMES = ["using-superpowers", "brainstorming", "writing-plans", "executing-plans", "subagent-driven-development"];
const OLD_TOOL_PATTERNS = [
	[/\bopenspec[ \t]+[a-z][a-z-]*/u, "an openspec command"],
	[/openspec\//u, "an openspec/ path"],
	[/\.openspec\.yaml\b/u, "the .openspec.yaml metadata name"],
	[/\bopenspec-[a-z]/u, "an openspec-* skill name"],
	[/\bno_openspec_root\b/u, "the old no_openspec_root error code"],
	[/Bash\(openspec:/u, "the old openspec tool permission"],
];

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

/** Assert text names only the renamed tool surfaces. */
function assertNoOldToolNames(text, label) {
	for (const [pattern, description] of OLD_TOOL_PATTERNS) {
		assert.doesNotMatch(text, pattern, `${label} keeps ${description}`);
	}
}

const registered = workflowSkills(FAKE_CLI);
const ponytailRegistered = ponytailSkills();
const hissRegistered = bundledHissSkills(FAKE_CLI);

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
	for (const name of HISS_SKILL_NAMES) {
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
	assert.equal(hissRegistered.length, HISS_SKILL_NAMES.length);
	assert.equal(ponytailRegistered.length, PONYTAIL_SKILL_NAMES.length);
	assert.deepEqual(
		hissRegistered.map((skill) => skill.name),
		HISS_SKILL_NAMES,
	);
	assert.deepEqual(
		HISS_SKILL_NAMES.map((name) => upstreamSkillName("openspec", name)).sort(),
		skillDirs(join(upstreamRoot, "openspec")),
		"registered hiss names map onto the upstream openspec baselines",
	);
});

test("every derived skill parses under its registered name against an upstream-named baseline", () => {
	const sources = [
		["superpowers", UPSTREAM_SKILLS, UPSTREAM_SKILLS],
		["ponytail", PONYTAIL_SKILL_NAMES, PONYTAIL_SKILL_NAMES],
		["openspec", HISS_SKILL_NAMES, HISS_SKILL_NAMES.map((name) => upstreamSkillName("openspec", name))],
	];
	const expected = new Set();
	for (const [source, registeredNames, baselineNames] of sources) {
		const baselines = skillDirs(join(upstreamRoot, source));
		assert.deepEqual(baselines, [...baselineNames].sort(), `${source} baselines keep upstream names`);
		registeredNames.forEach((name, index) => {
			const baselineName = baselineNames[index];
			expected.add(name);
			const baselinePath = join(upstreamRoot, source, baselineName, "SKILL.md");
			const derivedPath = join(skillsRoot, name, "SKILL.md");
			assert.ok(existsSync(baselinePath), `missing baseline ${source}/${baselineName}`);
			assert.ok(existsSync(derivedPath), `missing derived ${name}`);
			const baseline = parseSkillFile(baselinePath);
			const derived = parseSkillFile(derivedPath);
			assert.equal(baseline.name, baselineName, `${source}/${baselineName} baseline name`);
			assert.equal(derived.name, name, `${name} derived name`);
			assert.equal(derived.description.length > 0, true, `${name} derived description`);
			assert.equal(derived.content.length > 0, true, `${name} derived content`);
		});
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
		assert.doesNotMatch(text, /\binstall\b[^\n]{0,40}\b(?:openspec|hiss-cli)\b[^\n]{0,20}\bcli\b/iu, `${path} tells the agent to install the CLI separately`);
		assert.doesNotMatch(text, /obra\/superpowers|~\/\.superpowers/iu, `${path} keeps Superpowers product identity`);
	}
	const diagnosis = readFileSync(join(skillsRoot, "diagnosing-superpowers", "SKILL.md"), "utf8");
	assert.match(diagnosis, /dsh-hiss-work/u, "diagnosing-superpowers names this plugin");
	assert.match(diagnosis, /hilariouhiss\/dsh-hiss-plugins/u, "diagnosing-superpowers names this repository");
	const ponytail = readFileSync(join(skillsRoot, "ponytail", "SKILL.md"), "utf8");
	assert.match(ponytail, /bundled with dsh-hiss-work/iu, "ponytail states it is bundled");
	assert.match(ponytail, /\/ponytail lite\|full\|ultra/u, "ponytail keeps level switching");
});

test("derived skills and wrappers name only hiss-cli commands, .hiss paths and hiss skills", () => {
	const texts = derivedTexts();
	assert.ok(texts.length > 0, "lib/skills is empty");
	for (const [path, text] of texts) assertNoOldToolNames(text, path);
	const wrappers = workflowSkills(FAKE_CLI).filter((skill) => WRAPPER_NAMES.includes(skill.name));
	assert.deepEqual(
		wrappers.map((skill) => skill.name),
		WRAPPER_NAMES,
	);
	for (const skill of wrappers) {
		assert.equal(skill.source, "plugin", skill.name);
		assertNoOldToolNames(skill.content, `${skill.name} wrapper`);
	}
	const finishing = readFileSync(join(skillsRoot, "finishing-a-development-branch", "SKILL.md"), "utf8");
	assert.match(finishing, /planning artifacts live under `\.hiss\/`/u);
	const router = readFileSync(join(skillsRoot, "hiss", "SKILL.md"), "utf8");
	assert.match(router, /^name: hiss$/mu);
	assert.match(router, /Use for any edit to \.hiss\/config\.yaml/u);
	assert.match(router, /says "hiss" and no more specific OpenSpec skill fits/u);
	for (const name of HISS_SKILL_NAMES) {
		const text = readFileSync(join(skillsRoot, name, "SKILL.md"), "utf8");
		assert.match(text, new RegExp(`^name: ${name}$`, "mu"), `${name} frontmatter name`);
	}
	const proposalNotes = readFileSync(join(skillsRoot, "hiss-propose", "SKILL.md"), "utf8");
	assert.match(proposalNotes, /`hiss-cli instructions create --json`/u);
	assert.match(proposalNotes, /`no_hiss_root`/u);
	assert.match(proposalNotes, /`\.hiss\.yaml`/u);
	const archive = readFileSync(join(skillsRoot, "hiss-archive-change", "SKILL.md"), "utf8");
	assert.match(archive, /`hiss-sync-specs` workflow inline/u);
	assert.match(archive, /`<planningHome\.root>\/\.hiss\/specs\//u);
});

test("OpenSpec-derived skills reference only first-party hiss-cli commands", () => {
	const allowedFirst = new Set(["init", "context", "list", "show", "status", "instructions", "new", "validate", "archive", "sync", "version"]);
	const texts = derivedTexts().filter(([path]) => HISS_SKILL_NAMES.some((name) => path === name || path.startsWith(`${name}/`)));
	assert.ok(texts.length > 0, "no hiss-derived files found");
	let examples = 0;
	for (const [path, text] of texts) {
		assert.doesNotMatch(text, /\bopsx\b/iu, `${path} keeps an opsx alias`);
		assert.doesNotMatch(text, /\bconfig\.yml\b/u, `${path} names config.yml, which hiss-cli does not read`);
		assert.doesNotMatch(text, /--store\b|--schema\b|--help\b/u, `${path} keeps an unimplemented CLI flag`);
		assert.doesNotMatch(text, /\b(?:stores?|worksets?|lifecycle|presets?|feedback|dashboards?|profiles?)\b/iu, `${path} keeps a removed feature branch`);
		assert.doesNotMatch(text, /skill is (?:installed|unavailable)/iu, `${path} keeps a skill-install condition`);
		assert.doesNotMatch(text, /(?:[A-Za-z]:[\\/]|\/(?:Users|home|usr|opt|Program Files)\/)[^\s`"']*(?:openspec|hiss-cli)/iu, `${path} hardcodes an absolute CLI path`);
		assert.doesNotMatch(text, /bin\/(?:openspec|hiss-cli)\.js/u, `${path} hardcodes the CLI entry path`);
		const commandPattern = /\bhiss-cli[ \t]+([a-z][a-z-]*)(?:[ \t]+([a-z][a-z-]*))?/gu;
		for (const match of text.matchAll(commandPattern)) {
			examples += 1;
			const [, first, second] = match;
			assert.ok(allowedFirst.has(first), `${path} names unsupported command hiss-cli ${first}`);
			if (first === "new") assert.equal(second, "change", `${path} names unsupported command hiss-cli new ${second}`);
			if (first === "sync") assert.equal(second, "specs", `${path} names unsupported command hiss-cli sync ${second}`);
		}
	}
	assert.ok(examples > 0, "no hiss-cli command examples found");
});

test("hiss runtime registrations carry the generated CLI prefix, not derived files", () => {
	const expectedPrefix = `> The bundled hiss-cli command prefix is: \`${FAKE_CLI}\``;
	for (const skill of hissRegistered) {
		assert.match(skill.content, /^> Plugin runtime note: this bundled skill is provided by dsh-hiss-work\.$/mu, skill.name);
		assert.ok(skill.content.includes(expectedPrefix), `${skill.name} omits the CLI command prefix`);
		assert.match(skill.content, /Every `hiss-cli \.\.\.` example below is shorthand for that bundled command: replace the leading `hiss-cli` with the command prefix above\./u, skill.name);
		assert.match(skill.content, /Do not look up `hiss-cli` on PATH or install\/upgrade a global CLI\./u, skill.name);
		assertNoOldToolNames(skill.content, `${skill.name} runtime content`);
		assert.equal(norm(skill.path), norm(join(skillsRoot, skill.name, "SKILL.md")), skill.name);
		assert.equal(norm(skill.resourceBase.path), norm(join(skillsRoot, skill.name)), skill.name);
	}
	for (const [path, text] of derivedTexts().filter(([path]) => HISS_SKILL_NAMES.some((name) => path === name || path.startsWith(`${name}/`)))) {
		assert.equal(text.includes(FAKE_CLI), false, `${path} embeds the generated CLI prefix`);
		assert.doesNotMatch(text, /node_modules|dsh-hiss-work\/bin|DeepSeek Harness/u, `${path} embeds an installed path`);
	}
	assert.ok(existsSync(join(skillsRoot, "hiss", "references", "answers.md")), "hiss router references moved with it");
});
