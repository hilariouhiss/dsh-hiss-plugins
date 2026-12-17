#!/usr/bin/env node
/**
 * Explicit development-time upstream sync. Runtime never runs this script.
 *   node scripts/sync-upstream.mjs --check
 *   node scripts/sync-upstream.mjs openspec <version>
 *   node scripts/sync-upstream.mjs superpowers <git-ref>
 */
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = join(repo, "dsh-hiss-plugins");
const lockPath = join(pkg, "upstream.lock.json");
const vendor = join(pkg, "vendor", "openspec");
const upstream = join(pkg, "lib", "workflow", "upstream");
const openspecSkills = join(pkg, "lib", "workflow", "openspec-skills");
const RETAINED = ["test-driven-development", "systematic-debugging", "verification-before-completion", "requesting-code-review", "receiving-code-review", "using-git-worktrees", "finishing-a-development-branch", "diagnosing-superpowers", "dispatching-parallel-agents", "writing-skills"];
const SUPER_POWERS_URL = "https://github.com/obra/superpowers.git";

function filesUnder(root, out = []) {
	for (const entry of readdirSync(root, { withFileTypes: true })) {
		const path = join(root, entry.name);
		if (entry.isDirectory()) filesUnder(path, out);
		else if (entry.isFile()) out.push(path);
	}
	return out;
}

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

function readLock() { return JSON.parse(readFileSync(lockPath, "utf8")); }
function writeLock(lock) { writeFileSync(lockPath, JSON.stringify(lock, null, "\t") + "\n"); }

function notices() {
	const found = new Map();
	function add(jsonPath) {
		try {
			const p = JSON.parse(readFileSync(jsonPath, "utf8"));
			if (!p.name || !p.version) return;
			found.set(`${p.name}@${p.version}`, `${p.name}@${p.version} — ${p.license ?? "UNKNOWN"}`);
		} catch {}
	}
	const moduleRoot = join(vendor, "node_modules");
	if (existsSync(moduleRoot)) {
		for (const entry of readdirSync(moduleRoot, { withFileTypes: true })) {
			if (!entry.isDirectory() || entry.name === ".bin") continue;
			if (entry.name.startsWith("@")) {
				for (const child of readdirSync(join(moduleRoot, entry.name), { withFileTypes: true })) if (child.isDirectory()) add(join(moduleRoot, entry.name, child.name, "package.json"));
			} else add(join(moduleRoot, entry.name, "package.json"));
		}
	}
	const linesOut = [
		"# Third-party notices",
		"",
		"The plugin bundles the unmodified OpenSpec CLI and its runtime dependency closure under vendor/openspec. Each installed package keeps its own license file. upstream.lock.json pins the exact trees.",
		"",
		"Bundled OpenSpec skill files under lib/workflow/openspec-skills are generated from the pinned CLI templates; see lib/workflow/openspec-skills-NOTICE.md for source and license.",
		"",
		"Retained Superpowers skill snapshots are under lib/workflow/upstream with their upstream license/source recorded in upstream.lock.json. Plugin-authored wrapper skills are not upstream copies.",
		"",
		"Bundled Ponytail skills under lib/ponytail/skills are verbatim upstream v4.9.0 copies; see lib/ponytail/ponytail-NOTICE.md for source and license.",
		"",
		"Runtime dependency @colbymchenry/codegraph@1.6.7 and its installed platform bundle are MIT-licensed CodeGraph software; the plugin launches the bundled executable only as a subprocess from its own dependency tree.",
		"",
		"## Bundled OpenSpec and dependencies",
		"",
		...[...found.values()].sort().map((line) => `- ${line}`),
		"",
	];
	writeFileSync(join(pkg, "THIRD_PARTY_NOTICES.md"), linesOut.join("\n"));
}

function check() {
	const lock = readLock();
	const installed = JSON.parse(readFileSync(join(vendor, "package.json"), "utf8"));
	if (installed.version !== lock.openspec.version) throw new Error(`OpenSpec vendor version ${installed.version} does not match lock ${lock.openspec.version}`);
	if (treeHash(vendor) !== lock.openspec.treeHash) throw new Error("OpenSpec vendor bytes do not match upstream.lock.json");
	if (treeHash(openspecSkills) !== lock.openspec.bundledSkillsTreeHash) throw new Error("Bundled OpenSpec skills differ from upstream.lock.json");
	for (const name of lock.superpowers.skills) {
		if (treeHash(join(upstream, name, "")) === null || treeHash(join(upstream, name)) !== lock.superpowers.hashes[name]) throw new Error(`Superpowers snapshot differs from lock: ${name}`);
	}
	console.log(`upstream lock OK — OpenSpec ${lock.openspec.version}, Superpowers ${lock.superpowers.commit}`);
}

async function writeBundledOpenspecSkills(version) {
	const moduleUrl = pathToFileURL(join(vendor, "dist", "core", "skill-installer.js")).href + `?version=${encodeURIComponent(version)}`;
	const { expectedSkillFiles } = await import(moduleUrl);
	const skills = expectedSkillFiles(version);
	rmSync(openspecSkills, { recursive: true, force: true });
	for (const [name, files] of skills) {
		for (const [relative, text] of files) {
			const destination = join(openspecSkills, name, ...relative.split("/"));
			mkdirSync(dirname(destination), { recursive: true });
			writeFileSync(destination, text);
		}
	}
}

async function syncOpenspec(version) {
	if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u.test(version)) throw new Error("pass an exact OpenSpec version");
	const temp = mkdtempSync(join(tmpdir(), "hiss-sync-openspec-"));
	try {
		const npm = process.platform === "win32" ? "npm.cmd" : "npm";
		execFileSync(npm, ["install", "--prefix", temp, "--ignore-scripts", "--no-audit", "--no-fund", "--save-exact", `@fission-ai/openspec@${version}`], { stdio: "inherit" });
		const installed = join(temp, "node_modules", "@fission-ai", "openspec");
		rmSync(vendor, { recursive: true, force: true });
		cpSync(installed, vendor, { recursive: true });
		const modules = join(temp, "node_modules");
		for (const entry of readdirSync(modules, { withFileTypes: true })) {
			if (entry.name === "@fission-ai" || entry.name === ".bin") continue;
			cpSync(join(modules, entry.name), join(vendor, "node_modules", entry.name), { recursive: true });
		}
		await writeBundledOpenspecSkills(version);
		const lock = readLock();
		lock.openspec.version = version;
		lock.openspec.treeHash = treeHash(vendor);
		lock.openspec.bundledSkillsTreeHash = treeHash(openspecSkills);
		writeLock(lock);
		notices();
		console.log(`synced OpenSpec ${version}; review the diff and run tests`);
	} finally { rmSync(temp, { recursive: true, force: true }); }
}

function syncSuperpowers(ref) {
	const temp = mkdtempSync(join(tmpdir(), "hiss-sync-superpowers-"));
	try {
		execFileSync("git", ["clone", "--quiet", "--filter=blob:none", "--no-checkout", SUPER_POWERS_URL, temp], { stdio: "inherit" });
		execFileSync("git", ["-C", temp, "fetch", "--quiet", "--depth", "1", "origin", ref], { stdio: "inherit" });
		execFileSync("git", ["-C", temp, "checkout", "--quiet", "FETCH_HEAD"], { stdio: "inherit" });
		const commit = execFileSync("git", ["-C", temp, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
		const lock = readLock();
		lock.superpowers.commit = commit;
		lock.superpowers.hashes = {};
		for (const name of RETAINED) {
			const source = join(temp, "skills", name);
			if (!existsSync(join(source, "SKILL.md"))) throw new Error(`upstream no longer has skill: ${name}`);
			const dest = join(upstream, name);
			rmSync(dest, { recursive: true, force: true });
			cpSync(source, dest, { recursive: true });
			lock.superpowers.hashes[name] = treeHash(dest);
		}
		writeLock(lock);
		console.log(`synced Superpowers ${commit}. Review upstream diffs for replaced planning skills manually; they are not copied.`);
	} finally { rmSync(temp, { recursive: true, force: true }); }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
	const args = process.argv.slice(2);
	try {
		if (args[0] === "--check") check();
		else if (args[0] === "openspec" && args[1] && args.length === 2) await syncOpenspec(args[1]);
		else if (args[0] === "superpowers" && args[1] && args.length === 2) syncSuperpowers(args[1]);
		else throw new Error("usage: sync-upstream.mjs --check | openspec <version> | superpowers <git-ref>");
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	}
}
