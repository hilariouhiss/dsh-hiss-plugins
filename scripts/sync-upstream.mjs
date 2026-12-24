#!/usr/bin/env node
/**
 * Explicit development-time upstream sync. Runtime never runs this script.
 *   node scripts/sync-upstream.mjs --check
 *   node scripts/sync-upstream.mjs --accept <skill...>
 *   node scripts/sync-upstream.mjs openspec <version>
 *   node scripts/sync-upstream.mjs superpowers <git-ref>
 *   node scripts/sync-upstream.mjs ponytail <git-ref>
 *   node scripts/sync-upstream.mjs --notices
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = join(repo, "dsh-hiss-work");
const lockPath = join(pkg, "upstream.lock.json");
const upstreamRoot = join(pkg, "upstream");
const skillsRoot = join(pkg, "lib", "skills");
const noticesPath = join(pkg, "THIRD_PARTY_NOTICES.md");
const SOURCES = ["superpowers", "ponytail", "openspec"];
const OPENSPEC_TEMPLATE_FUNCTIONS = [
	["openspec-explore", "getExploreSkillTemplate"],
	["openspec-new-change", "getNewChangeSkillTemplate"],
	["openspec-continue-change", "getContinueChangeSkillTemplate"],
	["openspec-apply-change", "getApplyChangeSkillTemplate"],
	["openspec-update-change", "getUpdateChangeSkillTemplate"],
	["openspec-ff-change", "getFfChangeSkillTemplate"],
	["openspec-sync-specs", "getSyncSpecsSkillTemplate"],
	["openspec-archive-change", "getArchiveChangeSkillTemplate"],
	["openspec-bulk-archive-change", "getBulkArchiveChangeSkillTemplate"],
	["openspec-verify-change", "getVerifyChangeSkillTemplate"],
	["openspec-onboard", "getOnboardSkillTemplate"],
	["openspec-propose", "getOpsxProposeSkillTemplate"],
];
const COMMAND_TO_SKILL = new Map([
	["explore", "openspec-explore"],
	["new", "openspec-new-change"],
	["continue", "openspec-continue-change"],
	["apply", "openspec-apply-change"],
	["update", "openspec-update-change"],
	["ff", "openspec-ff-change"],
	["sync", "openspec-sync-specs"],
	["archive", "openspec-archive-change"],
	["bulk-archive", "openspec-bulk-archive-change"],
	["verify", "openspec-verify-change"],
	["onboard", "openspec-onboard"],
	["propose", "openspec-propose"],
	["router", "openspec"],
]);

/**
 * Upstream baseline directory name for one registered skill. OpenSpec-derived
 * skills register as `hiss` and `hiss-*` while their baselines keep the
 * upstream `openspec` and `openspec-*` names; other sources are identity.
 * @param {string} source upstream source key.
 * @param {string} registered registered skill name.
 * @returns {string} upstream baseline skill name.
 */
export function upstreamSkillName(source, registered) {
	if (source !== "openspec") return registered;
	if (registered === "hiss") return "openspec";
	if (registered.startsWith("hiss-")) return `openspec-${registered.slice("hiss-".length)}`;
	return registered;
}

/**
 * Registered skill name for one upstream baseline name.
 * @param {string} source upstream source key.
 * @param {string} upstream upstream baseline skill name.
 * @returns {string} registered skill name.
 */
export function registeredSkillName(source, upstream) {
	if (source !== "openspec") return upstream;
	if (upstream === "openspec") return "hiss";
	if (upstream.startsWith("openspec-")) return `hiss-${upstream.slice("openspec-".length)}`;
	return upstream;
}

/** Label one locked skill by registered name and, when different, upstream name. */
function skillLabel(source, name, upstream) {
	return upstream === name ? `${name} (${source})` : `${name} (${source}; upstream ${upstream})`;
}

/** List every regular file under a root. */
function filesUnder(root, out = []) {
	for (const entry of readdirSync(root, { withFileTypes: true })) {
		const path = join(root, entry.name);
		if (entry.isDirectory()) filesUnder(path, out);
		else if (entry.isFile()) out.push(path);
	}
	return out;
}

/**
 * SHA-256 over relative file names and bytes, in path order.
 * @param {string} root directory to hash.
 * @returns {string|null} hex digest, or null when the directory is missing.
 */
export function treeHash(root) {
	if (!existsSync(root)) return null;
	const hash = createHash("sha256");
	for (const file of filesUnder(root).sort((a, b) => relative(root, a).localeCompare(relative(root, b)))) {
		hash.update(relative(root, file).split(sep).join("/"));
		hash.update("\0");
		hash.update(readFileSync(file));
		hash.update("\n");
	}
	return hash.digest("hex");
}

/** Read a skill tree as a map of slash-separated relative path to bytes. */
function readTree(root) {
	const files = new Map();
	if (!existsSync(root)) return files;
	for (const file of filesUnder(root)) files.set(relative(root, file).split(sep).join("/"), readFileSync(file));
	return files;
}

/** Replace a skill tree with exactly the given files. */
function writeTree(root, files) {
	rmSync(root, { recursive: true, force: true });
	for (const [relativePath, content] of files) {
		const destination = join(root, ...relativePath.split("/"));
		mkdirSync(dirname(destination), { recursive: true });
		writeFileSync(destination, content);
	}
}

/** Read the lock file. */
function readLock() { return JSON.parse(readFileSync(lockPath, "utf8")); }

/** Write the lock file and regenerate the notices derived from it. */
function writeLock(lock) {
	writeFileSync(lockPath, JSON.stringify(lock, null, "\t") + "\n");
	notices(lock);
}

/** Regenerate THIRD_PARTY_NOTICES.md from the pinned sources in the lock. */
function notices(lock) {
	const skillList = (source) => Object.keys(lock[source].skills).join(", ");
	const lines = [
		"# Third-party notices",
		"",
		"dsh-hiss-work registers first-party derived skills under `lib/skills/`. Their verbatim upstream baselines live under `upstream/<source>/` for provenance and sync only; no baseline is ever registered at runtime. `upstream.lock.json` records each source's pinned upstream revision and each skill's `base` and `derived` tree hashes.",
		"",
		"## Superpowers",
		"",
		"- Repository: https://github.com/obra/superpowers",
		`- Pinned commit: \`${lock.superpowers.commit}\``,
		"- License: MIT (Copyright (c) 2025 Jesse Vincent)",
		"- Source notice and change list: `upstream/superpowers/NOTICE.md`",
		`- Skills: ${skillList("superpowers")}`,
		"",
		"## Ponytail",
		"",
		"- Repository: https://github.com/DietrichGebert/ponytail",
		`- Version: \`${lock.ponytail.version}\``,
		`- Snapshot commit: \`${lock.ponytail.commit}\``,
		"- License: MIT (Copyright (c) 2026 dsh-ponytail contributors; portions Copyright (c) Dietrich Gebert)",
		"- Source notice and change list: `upstream/ponytail/NOTICE.md`",
		`- Skills: ${skillList("ponytail")}`,
		"",
		"## OpenSpec",
		"",
		"- Repository: https://github.com/Fission-AI/OpenSpec",
		`- Package: \`${lock.openspec.package}@${lock.openspec.version}\``,
		"- License: MIT (Copyright (c) 2025 FISSION AI INC)",
		"- Source notice and change list: `upstream/openspec/NOTICE.md`",
		`- Skills: ${skillList("openspec")}`,
		"",
		"## Legend Skills",
		"",
		"- Repository: https://github.com/legendapp/legend-skills",
		"- Pinned commit: `ae2899de0f3ae2f8e6242a644558c4547afcf0f0`",
		"- License: MIT (Copyright (c) 2026 LegendApp)",
		"- Source notice and change list: `upstream/legend-skills/NOTICE.md`",
		"- Adapted skill: `simplify` (code-built at `lib/extend/simplify-skill.js`; no baseline tree)",
		"",
		"## Runtime dependency",
		"",
		"- @colbymchenry/codegraph@1.6.7 — MIT. CodeGraph and its installed platform bundle are MIT-licensed; the plugin launches the bundled executable only as a subprocess from its own dependency tree.",
		"",
	];
	writeFileSync(noticesPath, lines.join("\n"));
}

/** Verify every baseline hash against `base` and every derived hash against `derived`. */
function check() {
	const lock = readLock();
	const problems = [];
	for (const source of SOURCES) {
		for (const [name, entry] of Object.entries(lock[source].skills)) {
			const upstream = upstreamSkillName(source, name);
			const label = skillLabel(source, name, upstream);
			const base = treeHash(join(upstreamRoot, source, upstream));
			if (base === null) problems.push(`baseline missing: ${label}`);
			else if (base !== entry.base) problems.push(`baseline mismatch: ${label} expected ${entry.base} got ${base}`);
			const derived = treeHash(join(skillsRoot, name));
			if (derived === null) problems.push(`derived missing: ${label}`);
			else if (derived !== entry.derived) problems.push(`derived mismatch: ${label} expected ${entry.derived} got ${derived}`);
		}
	}
	if (problems.length > 0) throw new Error(problems.join("\n"));
	console.log(`upstream lock OK — Superpowers ${lock.superpowers.commit}, Ponytail ${lock.ponytail.version} (${lock.ponytail.commit}), OpenSpec ${lock.openspec.version}`);
}

/** Record current baseline and derived hashes for the named skills. */
function accept(names) {
	const lock = readLock();
	for (const name of names) {
		const source = SOURCES.find((candidate) => Object.hasOwn(lock[candidate].skills, name));
		if (!source) throw new Error(`unknown skill: ${name}`);
		const upstream = upstreamSkillName(source, name);
		const baseDir = join(upstreamRoot, source, upstream);
		const derivedDir = join(skillsRoot, name);
		if (!existsSync(join(baseDir, "SKILL.md"))) throw new Error(`missing baseline for ${name} (upstream ${upstream}): ${baseDir}`);
		if (!existsSync(join(derivedDir, "SKILL.md"))) throw new Error(`missing derived skill for ${name}: ${derivedDir}`);
		const base = treeHash(baseDir);
		const derived = treeHash(derivedDir);
		lock[source].skills[name] = { base, derived };
		console.log(`accepted ${name} (${source}): base ${base} derived ${derived}`);
	}
	writeLock(lock);
}

/** Split text into lines without a trailing empty line. */
function toLines(text) {
	const lines = text.replace(/\r\n/gu, "\n").split("\n");
	if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
	return lines;
}

/**
 * Line-based unified diff with a bounded output size.
 * @param {string} oldText previous file text.
 * @param {string} newText refreshed file text.
 * @param {string} label path shown in the ---/+++ headers.
 * @returns {string} unified diff, possibly truncated.
 */
function boundedUnifiedDiff(oldText, newText, label) {
	const a = toLines(oldText);
	const b = toLines(newText);
	const n = a.length;
	const m = b.length;
	const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
	for (let i = n - 1; i >= 0; i -= 1) {
		for (let j = m - 1; j >= 0; j -= 1) {
			dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
		}
	}
	const ops = [];
	let i = 0;
	let j = 0;
	while (i < n && j < m) {
		if (a[i] === b[j]) {
			ops.push({ type: "equal", line: a[i] });
			i += 1;
			j += 1;
		} else if (dp[i + 1][j] >= dp[i][j + 1]) {
			ops.push({ type: "delete", line: a[i] });
			i += 1;
		} else {
			ops.push({ type: "insert", line: b[j] });
			j += 1;
		}
	}
	while (i < n) ops.push({ type: "delete", line: a[i++] });
	while (j < m) ops.push({ type: "insert", line: b[j++] });

	const oldBefore = new Array(ops.length);
	const newBefore = new Array(ops.length);
	let oldLine = 1;
	let newLine = 1;
	for (let k = 0; k < ops.length; k += 1) {
		oldBefore[k] = oldLine;
		newBefore[k] = newLine;
		if (ops[k].type !== "insert") oldLine += 1;
		if (ops[k].type !== "delete") newLine += 1;
	}
	const changes = [];
	for (let k = 0; k < ops.length; k += 1) if (ops[k].type !== "equal") changes.push(k);
	if (changes.length === 0) return "";
	const context = 3;
	const clusters = [];
	for (const index of changes) {
		const last = clusters[clusters.length - 1];
		if (last && index - last[1] <= context * 2 + 1) last[1] = index;
		else clusters.push([index, index]);
	}
	const lines = [`--- a/${label}`, `+++ b/${label}`];
	for (const [first, last] of clusters) {
		const start = Math.max(0, first - context);
		const end = Math.min(ops.length, last + 1 + context);
		let oldCount = 0;
		let newCount = 0;
		for (let k = start; k < end; k += 1) {
			if (ops[k].type !== "insert") oldCount += 1;
			if (ops[k].type !== "delete") newCount += 1;
		}
		lines.push(`@@ -${oldBefore[start]},${oldCount} +${newBefore[start]},${newCount} @@`);
		for (let k = start; k < end; k += 1) {
			const prefix = ops[k].type === "equal" ? " " : ops[k].type === "delete" ? "-" : "+";
			lines.push(`${prefix}${ops[k].line}`);
		}
	}
	const maxLines = 80;
	const maxChars = 12000;
	let output = lines.slice(0, maxLines).join("\n");
	let truncated = lines.length > maxLines;
	if (output.length > maxChars) {
		output = output.slice(0, maxChars);
		truncated = true;
	}
	if (truncated) output += `\n... [diff truncated to ${maxLines} lines / ${maxChars} characters; ${lines.length} diff lines total]`;
	return output;
}

/** List added, modified and deleted files between two trees. */
function changedFiles(oldFiles, newFiles) {
	const paths = new Set([...oldFiles.keys(), ...newFiles.keys()]);
	const changes = [];
	for (const path of [...paths].sort()) {
		if (!oldFiles.has(path)) changes.push(`A ${path}`);
		else if (!newFiles.has(path)) changes.push(`D ${path}`);
		else if (!oldFiles.get(path).equals(newFiles.get(path))) changes.push(`M ${path}`);
	}
	return changes;
}

/**
 * Replace one source's baseline skill files with refreshed bytes and print what changed.
 * Skill hashes in the lock are deliberately left alone until `--accept`.
 */
function refreshBaseline(source, refreshed) {
	const names = Object.keys(readLock()[source].skills);
	const changed = [];
	for (const name of names) {
		const upstream = upstreamSkillName(source, name);
		const next = refreshed.get(upstream);
		if (!next) throw new Error(`upstream no longer has skill: ${upstream}`);
		const target = join(upstreamRoot, source, upstream);
		const previous = readTree(target);
		const changes = changedFiles(previous, next);
		if (changes.length === 0) continue;
		changed.push(name);
		const label = upstream === name ? name : `${name} (upstream ${upstream})`;
		console.log(`\n[sync ${source}] ${label} needs porting; changed files:`);
		for (const change of changes) console.log(`  ${change}`);
		if (previous.has("SKILL.md") && next.has("SKILL.md")) {
			const diff = boundedUnifiedDiff(previous.get("SKILL.md").toString("utf8"), next.get("SKILL.md").toString("utf8"), `upstream/${source}/${upstream}/SKILL.md`);
			console.log(diff);
		} else {
			console.log("  SKILL.md: no unified diff (added or removed)");
		}
		writeTree(target, next);
	}
	return changed;
}

/** Clone `repository` at `ref` into a fresh temporary directory. */
function cloneAt(repository, ref, label) {
	const temp = mkdtempSync(join(tmpdir(), `hiss-sync-${label}-`));
	try {
		execFileSync("git", ["clone", "--quiet", "--filter=blob:none", "--no-checkout", repository, temp], { stdio: "inherit" });
		execFileSync("git", ["-C", temp, "fetch", "--quiet", "--depth", "1", "origin", ref], { stdio: "inherit" });
		execFileSync("git", ["-C", temp, "checkout", "--quiet", "FETCH_HEAD"], { stdio: "inherit" });
		const commit = execFileSync("git", ["-C", temp, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
		return { temp, commit };
	} catch (error) {
		rmSync(temp, { recursive: true, force: true });
		throw error;
	}
}

/** Refresh the Superpowers baseline from one git ref; writes no skill hashes. */
function syncSuperpowers(ref) {
	const lock = readLock();
	const repository = lock.superpowers.repository ?? "https://github.com/obra/superpowers.git";
	const clone = cloneAt(repository, ref, "superpowers");
	try {
		const refreshed = new Map();
		for (const name of Object.keys(lock.superpowers.skills)) {
			const source = join(clone.temp, "skills", name);
			if (!existsSync(join(source, "SKILL.md"))) throw new Error(`upstream no longer has skill: ${name}`);
			refreshed.set(name, readTree(source));
		}
		lock.superpowers.commit = clone.commit;
		const changed = refreshBaseline("superpowers", refreshed);
		writeLock(lock);
		if (changed.length === 0) console.log(`synced Superpowers ${clone.commit}; baselines already up to date`);
		else {
			console.log(`\nsynced Superpowers ${clone.commit}; port the derived skills then run --accept: ${changed.join(" ")}`);
		}
	} finally {
		rmSync(clone.temp, { recursive: true, force: true });
	}
}

/** Locate one upstream Ponytail skill directory, failing clearly when the layout differs. */
function findPonytailSkill(root, name) {
	const candidates = [
		join(root, "skills", name),
		join(root, "plugins", "ponytail", "skills", name),
		join(root, ".claude", "skills", name),
		join(root, "packages", "ponytail", "skills", name),
		join(root, name),
	];
	for (const candidate of candidates) if (existsSync(join(candidate, "SKILL.md"))) return candidate;
	const matches = [];
	function search(directory, depth) {
		if (depth > 5) return;
		for (const entry of readdirSync(directory, { withFileTypes: true })) {
			if (!entry.isDirectory() || entry.name === ".git" || entry.name === "node_modules") continue;
			const path = join(directory, entry.name);
			if (entry.name === name && existsSync(join(path, "SKILL.md"))) matches.push(path);
			else search(path, depth + 1);
		}
	}
	search(root, 0);
	if (matches.length === 1) return matches[0];
	if (matches.length > 1) throw new Error(`upstream ponytail layout is ambiguous for ${name}: ${matches.join(", ")}`);
	throw new Error(`upstream ponytail layout changed: no ${name}/SKILL.md found under ${candidates.join(", ")} or elsewhere in the repository`);
}

/** Refresh the Ponytail baseline from one git ref; writes no skill hashes. */
function syncPonytail(ref) {
	const lock = readLock();
	const repository = lock.ponytail.repository ?? "https://github.com/DietrichGebert/ponytail.git";
	const clone = cloneAt(repository, ref, "ponytail");
	try {
		const refreshed = new Map();
		for (const name of Object.keys(lock.ponytail.skills)) {
			const source = findPonytailSkill(clone.temp, name);
			refreshed.set(name, readTree(source));
		}
		const packagePath = join(clone.temp, "package.json");
		if (existsSync(packagePath)) {
			const upstreamPackage = JSON.parse(readFileSync(packagePath, "utf8"));
			if (typeof upstreamPackage.version === "string" && upstreamPackage.version.length > 0) lock.ponytail.version = upstreamPackage.version;
		} else if (/^v?\d+\.\d+\.\d+$/u.test(ref)) {
			lock.ponytail.version = ref.replace(/^v/u, "");
		}
		lock.ponytail.commit = clone.commit;
		const changed = refreshBaseline("ponytail", refreshed);
		writeLock(lock);
		if (changed.length === 0) console.log(`synced Ponytail ${lock.ponytail.version} (${clone.commit}); baselines already up to date`);
		else {
			console.log(`\nsynced Ponytail ${lock.ponytail.version} (${clone.commit}); port the derived skills then run --accept: ${changed.join(" ")}`);
		}
	} finally {
		rmSync(clone.temp, { recursive: true, force: true });
	}
}

/** Rewrite upstream `/opsx:<command>` references to bare skill names. */
function transformSharedSkillReferences(text) {
	return text.replace(/\/opsx:([a-z-]+)/gu, (match, commandId) => COMMAND_TO_SKILL.get(commandId) ?? match);
}

/** Render the upstream frontmatter and body, dropping only the volatile generatedBy line. */
function renderSkillFile(template, version, transform) {
	const instructions = transform ? transform(template.instructions) : template.instructions;
	const content = [
		"---",
		`name: ${template.name}`,
		`description: ${template.description}`,
		"allowed-tools: Bash(openspec:*)",
		`license: ${template.license || "MIT"}`,
		`compatibility: ${template.compatibility || "Requires openspec CLI."}`,
		"metadata:",
		`  author: ${template.metadata?.author || "openspec"}`,
		`  version: "${template.metadata?.version || "1.0"}"`,
		`  generatedBy: "${version}"`,
		...(template.metadata?.references ? [`  references: "${template.metadata.references}"`] : []),
		"---",
		"",
		instructions,
		"",
	].join("\n");
	return content.replace(/^ {2}generatedBy: .*\n/mu, "");
}

/**
 * Turn one extracted OpenSpec template into its skill files.
 * @param {object} template upstream template object.
 * @param {string} version generated release version.
 * @returns {Map<string, string>} relative path to text.
 */
export function renderSkillFiles(template, version) {
	const references = Object.entries(template.references ?? {});
	const files = new Map();
	if (references.length === 0) {
		files.set("SKILL.md", renderSkillFile(template, version, transformSharedSkillReferences));
		return files;
	}
	const digest = createHash("sha256");
	for (const [file, text] of references) {
		const content = transformSharedSkillReferences(text);
		files.set(`references/${file}`, content);
		digest.update(`${file}\n${content}\n`);
	}
	const skill = { ...template, metadata: { ...(template.metadata ?? {}), references: digest.digest("hex").slice(0, 12) } };
	files.set("SKILL.md", renderSkillFile(skill, version, transformSharedSkillReferences));
	return files;
}

/**
 * Extract skill templates from the pinned npm tarball in a temporary directory.
 * Only the pure template definition module is imported, in a child process from
 * the extracted tarball; the CLI entry, installer and package dependencies are
 * never installed or imported, and no CLI code enters the package.
 */
function syncOpenspec(version) {
	if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u.test(version)) throw new Error("pass an exact OpenSpec version");
	const lock = readLock();
	const temp = mkdtempSync(join(tmpdir(), "hiss-sync-openspec-"));
	try {
		const npm = process.platform === "win32" ? "npm.cmd" : "npm";
		execFileSync(npm, ["pack", `@fission-ai/openspec@${version}`, "--pack-destination", temp, "--ignore-scripts", "--no-audit", "--no-fund", "--silent"], { cwd: temp, stdio: ["ignore", "pipe", "inherit"] });
		const tarballs = readdirSync(temp).filter((entry) => entry.endsWith(".tgz"));
		if (tarballs.length !== 1) throw new Error(`expected one OpenSpec tarball in ${temp}, found ${tarballs.length}`);
		const extractDir = join(temp, "extracted");
		mkdirSync(extractDir, { recursive: true });
		execFileSync("tar", ["-xzf", join(temp, tarballs[0]), "-C", extractDir], { stdio: "inherit" });
		const packageDir = join(extractDir, "package");
		const packageJson = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
		if (packageJson.version !== version) throw new Error(`OpenSpec tarball version ${packageJson.version} does not match requested ${version}`);
		const templateModule = join(packageDir, "dist", "core", "templates", "skill-templates.js");
		if (!existsSync(templateModule)) throw new Error(`upstream OpenSpec layout changed: missing ${relative(temp, templateModule)}`);
		const dump = [
			`import { pathToFileURL } from "node:url";`,
			`const mod = await import(pathToFileURL(process.argv[1]).href);`,
			`const entries = [`,
			...OPENSPEC_TEMPLATE_FUNCTIONS.map(([name, fn]) => `  [${JSON.stringify(name)}, mod.${fn}()],`),
			`  [mod.ROUTER_SKILL_NAME, mod.getRouterSkillTemplate()],`,
			`];`,
			`process.stdout.write(JSON.stringify(entries));`,
		].join("\n");
		const serialized = execFileSync(process.execPath, ["--input-type=module", "-e", dump, templateModule], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
		const entries = JSON.parse(serialized);
		const refreshed = new Map();
		for (const [name, template] of entries) {
			const files = renderSkillFiles(template, version);
			refreshed.set(name, new Map([...files].map(([file, text]) => [file, Buffer.from(text, "utf8")])));
		}
		const lockedNames = Object.keys(lock.openspec.skills).map((name) => upstreamSkillName("openspec", name)).sort();
		const extractedNames = [...refreshed.keys()].sort();
		if (JSON.stringify(extractedNames) !== JSON.stringify(lockedNames)) {
			throw new Error(`upstream OpenSpec skill set changed: lock has [${lockedNames.join(", ")}], tarball has [${extractedNames.join(", ")}]`);
		}
		lock.openspec.version = version;
		const changed = refreshBaseline("openspec", refreshed);
		writeLock(lock);
		if (changed.length === 0) console.log(`synced OpenSpec ${version}; baselines already up to date`);
		else {
			console.log(`\nsynced OpenSpec ${version}; port the derived skills then run --accept: ${changed.join(" ")}`);
		}
	} finally {
		rmSync(temp, { recursive: true, force: true });
	}
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
	const args = process.argv.slice(2);
	try {
		if (args[0] === "--check" && args.length === 1) check();
		else if (args[0] === "--accept" && args.length >= 2) accept(args.slice(1));
		else if (args[0] === "--notices" && args.length === 1) notices(readLock());
		else if (args[0] === "openspec" && args[1] && args.length === 2) syncOpenspec(args[1]);
		else if (args[0] === "superpowers" && args[1] && args.length === 2) syncSuperpowers(args[1]);
		else if (args[0] === "ponytail" && args[1] && args.length === 2) syncPonytail(args[1]);
		else throw new Error("usage: sync-upstream.mjs --check | --accept <skill...> | --notices | openspec <version> | superpowers <git-ref> | ponytail <git-ref>");
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	}
}
