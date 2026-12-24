import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isManagedProjectSkill, migrateProjectSkills, migrateProjectSkillsForCwd } from "../../lib/workflow/project-skills.js";
import { workflowSkills } from "../../lib/workflow/skills.js";

const dirs = [];
function fixture() { const root = mkdtempSync(join(tmpdir(), "hiss-project-skills-")); dirs.push(root); return root; }
function put(root, relative, text = "original skill bytes") { const path = join(root, ...relative.split("/")); mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, text); return path; }
test.after(() => { for (const dir of dirs) rmSync(dir, { recursive: true, force: true }); });

test("all workflow runtime skill names are classified for project-level shielding", () => {
	for (const skill of workflowSkills("node hiss-cli.js")) assert.equal(isManagedProjectSkill(skill.name), true, skill.name);
	for (const name of ["brainstorming", "writing-plans", "diagnosing-superpowers", "dispatching-parallel-agents", "writing-skills", "hiss", "hiss-propose", "hiss-verify-change", "hiss-workflow"]) assert.equal(isManagedProjectSkill(name), true, name);
	for (const name of ["custom", "simplify", "ponytail", "my-openspec-helper", "my-hiss-helper", "openspec", "openspec-propose", "openspec-verify-change"]) assert.equal(isManagedProjectSkill(name), false, name);
});

test("project-level Superpowers and hiss skills move intact to the project backup", () => {
	const root = fixture();
	put(root, ".agents/skills/brainstorming/SKILL.md", "brain");
	put(root, ".agents/skills/hiss-propose/SKILL.md", "propose");
	put(root, ".agents/skills/custom/SKILL.md", "custom");
	put(root, ".dsh/skills/writing-plans/SKILL.md", "plans");
	put(root, ".dsh/skills/hiss.md", "flat hiss");
	put(root, ".agents/skills/openspec-propose/SKILL.md", "old name is not classified");
	put(root, ".dsh/skills/notes.md", "notes");
	mkdirSync(join(root, ".agents", "skills", "hiss-not-a-skill"), { recursive: true });
	put(root, ".agents/skills/custom/nested/hiss-propose/SKILL.md", "nested stays");
	const timestamp = "2026-12-16T00-00-00-000Z";
	const result = migrateProjectSkills(root, { timestamp });
	assert.equal(result.backupDir, join(root, ".dsh-hiss-work", "migration-backup", timestamp));
	assert.deepEqual(result.moved.map((item) => item.name).sort(), ["brainstorming", "hiss", "hiss-propose", "writing-plans"]);
	assert.deepEqual(result.errors, []);
	for (const relative of [".agents/skills/brainstorming", ".agents/skills/hiss-propose", ".dsh/skills/writing-plans", ".dsh/skills/hiss.md"]) assert.equal(existsSync(join(root, relative)), false, relative);
	assert.equal(readFileSync(join(result.backupDir, ".agents/skills/brainstorming/SKILL.md"), "utf8"), "brain");
	assert.equal(readFileSync(join(result.backupDir, ".agents/skills/hiss-propose/SKILL.md"), "utf8"), "propose");
	assert.equal(readFileSync(join(result.backupDir, ".dsh/skills/writing-plans/SKILL.md"), "utf8"), "plans");
	assert.equal(readFileSync(join(result.backupDir, ".dsh/skills/hiss.md"), "utf8"), "flat hiss");
	for (const relative of [".agents/skills/custom/SKILL.md", ".dsh/skills/notes.md", ".agents/skills/custom/nested/hiss-propose/SKILL.md", ".agents/skills/hiss-not-a-skill", ".agents/skills/openspec-propose/SKILL.md"]) assert.equal(existsSync(join(root, relative)), true, relative);
});

test("a second migration is a no-op and an existing backup directory is never overwritten", () => {
	const root = fixture();
	const timestamp = "2026-12-16T00-00-00-000Z";
	put(root, ".agents/skills/brainstorming/SKILL.md", "brain");
	mkdirSync(join(root, ".dsh-hiss-work", "migration-backup", timestamp), { recursive: true });
	const first = migrateProjectSkills(root, { timestamp });
	assert.equal(first.backupDir.endsWith(timestamp + "-2"), true);
	assert.equal(readFileSync(join(first.backupDir, ".agents/skills/brainstorming/SKILL.md"), "utf8"), "brain");
	const second = migrateProjectSkills(root, { timestamp });
	assert.deepEqual(second.moved, []);
	assert.equal(second.backupDir, null);
});

test("an existing .dsh-hiss-plugins backup directory is left untouched and never read", () => {
	const root = fixture();
	const timestamp = "2026-12-16T00-00-00-000Z";
	put(root, ".agents/skills/brainstorming/SKILL.md", "brain");
	const oldBackup = join(root, ".dsh-hiss-plugins", "migration-backup", timestamp);
	mkdirSync(oldBackup, { recursive: true });
	writeFileSync(join(oldBackup, "marker.txt"), "old backup");
	const result = migrateProjectSkills(root, { timestamp });
	assert.equal(result.backupDir, join(root, ".dsh-hiss-work", "migration-backup", timestamp));
	assert.equal(readFileSync(join(oldBackup, "marker.txt"), "utf8"), "old backup", "the old backup is untouched");
	assert.deepEqual(readdirSync(oldBackup), ["marker.txt"], "the new backup never lands under .dsh-hiss-plugins");
});

test("cwd migration starts at the nearest git project root", () => {
	const root = fixture();
	mkdirSync(join(root, ".git"));
	const nested = join(root, "packages", "app");
	mkdirSync(nested, { recursive: true });
	put(root, ".agents/skills/hiss-apply-change/SKILL.md", "apply");
	const result = migrateProjectSkillsForCwd(nested);
	assert.equal(result.root, root);
	assert.equal(result.moved.length, 1);
	assert.equal(existsSync(join(root, ".agents/skills/hiss-apply-change")), false);
});
