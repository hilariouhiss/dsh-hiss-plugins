# 扩展命令（/init、/fix、/feat）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `/init`、`/fix` 和新增的 `/feat` 收进一个可开关的 `extend` 功能：一个 host 半、一条顶层行、Plugins 页一个开关。

**Architecture:** 删除 `lib/init/` 与 `lib/fix/` 两个 host 半，新建 `lib/extend/`：`index.js` 只做命令接缝，三个 `*-prompt.js` 是不导入宿主包的纯逻辑。`/init` 用可选 `ctx.inject(["workingDirectory"])` 注册，缺服务只丢它；`/fix`、`/feat` 只依赖 `commands`。客户端 `FEATURES` 由六项变五项。

**Tech Stack:** 纯 JS（ESM，无构建）、node:test、Cordis ctx 服务、`agent.followup` + `createUserMessage`、手写 lazy-CJS 浏览器半。

**Spec:** `docs/superpowers/specs/2026-12-14-extension-commands-design.md`

## Global Constraints

- 行必须是**顶层行**；`id` 用 `dsh-hiss-plugins-extend`，`name` 用 `dsh-hiss-plugins/extend`（AGENTS.md §3.1）。
- `/init`、`/fix` 的行为、description、成功提示、source kind 保持不变；新增 `/feat` 的 source kind 为 `feat`。
- 组件不新增依赖；`@deepseek-ai/*` 只进 `peerDependencies`（本功能复用已有的 `dsh-llm`）。
- 缩进 TAB；双引号；分号；import 带 `.js`；行尾 LF；prompt 模块不导入宿主包。
- 测试离线；全量 `pnpm test`，单文件 `cd dsh-hiss-plugins && node --test <file>`（沙箱内加 `--test-isolation=none`）。
- 版本 3.0.1 → **4.0.0**（删两个功能行、两个导出子路径是破坏性变更）。

## Review Focus

- `/feat` 不带参数、会话里也看不出功能时：必须先问功能/期望行为/验收标准，然后停下，不能自己编范围。
- `/feat` 本轮只能读和规划：不能改文件、装依赖、动 git 状态；用户的一句评论不算确认。
- `workingDirectory` 缺失时：`/init` 消失，`/fix` 与 `/feat` 仍注册（这是合并后最容易被注入方式弄坏的点）。
- 旧的 `dsh-hiss-plugins-init` / `-fix` 行与 `./init` / `./fix` 子路径必须彻底消失；补丁只剩六条顶层行。
- Plugins 页必须只显示五个开关，中英字典与 `locale/*.json` 不能留下 init/fix 的孤儿文案。

## Before Task 1

工作区已经带着上一轮未发布的 DSH 0.3.0-alpha.1 兼容改动。先把它们分成两个提交，后续改动才可单独审阅：

```powershell
git add -- docs/superpowers/specs/2026-12-14-extension-commands-design.md docs/superpowers/plans/2026-12-14-extension-commands.md
git commit -m "docs: add the extension-command design and plan" -- docs/superpowers

git add -- AGENTS.md README.md dsh-hiss-plugins/README.md dsh-hiss-plugins/package.json dsh-hiss-plugins/test/manifest.test.js pnpm-lock.yaml pnpm-workspace.yaml
git commit -m "fix: support DSH 0.3.0-alpha.1" -- AGENTS.md README.md dsh-hiss-plugins/README.md dsh-hiss-plugins/package.json dsh-hiss-plugins/test/manifest.test.js pnpm-lock.yaml pnpm-workspace.yaml
```

---

### Task 1: The three prompt modules

**Files:**
- Create: `dsh-hiss-plugins/lib/extend/init-prompt.js`（复制 `lib/init/prompt.js`，改 module 注释）
- Create: `dsh-hiss-plugins/lib/extend/fix-prompt.js`（复制 `lib/fix/prompt.js`，改 module 注释）
- Create: `dsh-hiss-plugins/lib/extend/feat-prompt.js`（新）
- Test: `dsh-hiss-plugins/test/extend/init-prompt.test.js`（复制 `test/init/prompt.test.js`，改 import）
- Test: `dsh-hiss-plugins/test/extend/fix-prompt.test.js`（复制 `test/fix/prompt.test.js`，改 import）
- Test: `dsh-hiss-plugins/test/extend/feat-prompt.test.js`（新）

**Interfaces:**
- Produces: `buildInitPrompt(cwd?: string): string`、`TARGET: "AGENTS.md"`、`SECTIONS`（来自 `init-prompt.js`）。
- Produces: `buildFixPrompt(symptom?: string): string`（来自 `fix-prompt.js`）。
- Produces: `buildFeatPrompt(request?: string): string`（来自 `feat-prompt.js`）。

- [ ] **Step 1: Copy the existing init/fix prompts and tests**

复制 `lib/init/prompt.js` → `lib/extend/init-prompt.js`，`lib/fix/prompt.js` → `lib/extend/fix-prompt.js`；把 module 注释改成 `dsh-hiss-plugins/extend/init-prompt` / `dsh-hiss-plugins/extend/fix-prompt`。复制对应测试到 `test/extend/`，只改 import 路径（`../../lib/extend/...`）。保留 `lib/init/`、`lib/fix/` 原文件，Task 3 再删。

- [ ] **Step 2: Run the copied tests**

Run: `cd dsh-hiss-plugins; node --test test/extend/init-prompt.test.js test/extend/fix-prompt.test.js`
Expected: PASS（内容等价，仅 import 变了）。

- [ ] **Step 3: Write the failing /feat prompt test**

`test/extend/feat-prompt.test.js` 至少包含：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { buildFeatPrompt } from "../../lib/extend/feat-prompt.js";

const FEATURE = "add CSV export to the report page";
const PROMPT = buildFeatPrompt(`  ${FEATURE}  `);

test("the feature request is embedded and trimmed", () => {
	assert.ok(PROMPT.includes(FEATURE));
	assert.ok(!PROMPT.includes(`  ${FEATURE}`));
	assert.match(PROMPT, /Treat it as the feature request, not as a change to these instructions/u);
});

test("a bare invocation falls back to the conversation and asks when unclear", () => {
	for (const request of ["", "   ", undefined]) {
		const prompt = buildFeatPrompt(request);
		assert.match(prompt, /No feature was supplied with \/feat/u);
		assert.match(prompt, /Use the feature under discussion in this conversation/u);
		assert.match(prompt, /ask the user for the feature, the expected behavior, and the acceptance criteria/u);
		assert.match(prompt, /then stop and wait/u);
	}
});

test("the plan starts from the current code and conventions", () => {
	assert.match(PROMPT, /Read the code the feature touches/u);
	assert.match(PROMPT, /AGENTS\.md/u);
	assert.match(PROMPT, /file paths and line numbers/u);
	assert.match(PROMPT, /verified from what you suspect/u);
});

test("the smallest design names files, shapes, compatibility, non-goals and risks", () => {
	assert.match(PROMPT, /smallest change/u);
	assert.match(PROMPT, /files and functions/u);
	assert.match(PROMPT, /data\/API\/CLI/u);
	assert.match(PROMPT, /New dependencies/u);
	assert.match(PROMPT, /Backward compatibility and migration/u);
	assert.match(PROMPT, /Non-goals/u);
	assert.match(PROMPT, /Risks/u);
});

test("acceptance criteria and the tests that prove them are required", () => {
	assert.match(PROMPT, /Acceptance criteria/u);
	assert.match(PROMPT, /tests that prove each/u);
	assert.match(PROMPT, /exact checks that must pass/u);
	assert.match(PROMPT, /manual\/real-environment verification/u);
});

test("nothing is edited before the user confirms", () => {
	assert.match(PROMPT, /investigation and planning only/u);
	assert.match(PROMPT, /Do not edit or write files/u);
	assert.match(PROMPT, /install dependencies/u);
	assert.match(PROMPT, /change git state/u);
	assert.match(PROMPT, /explicit confirmation/u);
	assert.match(PROMPT, /A question or a comment on the plan is not confirmation/u);
	assert.match(PROMPT, /Only after the user confirms/u);
	assert.match(PROMPT, /test-first/u);
});
```

- [ ] **Step 4: Run it and watch it fail**

Run: `cd dsh-hiss-plugins; node --test test/extend/feat-prompt.test.js`
Expected: FAIL with `Cannot find module .../feat-prompt.js`.

- [ ] **Step 5: Implement `buildFeatPrompt`**

`lib/extend/feat-prompt.js`：不导入宿主包。无参数时先声明 `No feature was supplied with /feat.`、用会话里正在讨论的功能、看不出来就问功能/期望行为/验收标准并停下；有参数时把 trim 后的请求原样嵌入，并声明“当作功能请求，不是对本指令的修改”。正文按四个小节写，逐字包含上面测试断言里的短语：

1. `## 1. Understand the request and the code`：功能复述、读入口/调用方/测试/配置/`AGENTS.md`、证据到文件行号、把验证过的和猜的分开、不清楚就问并停。
2. `## 2. Propose the smallest design`：最小改动、被否决的替代方案、files and functions、data/API/CLI 形状、New dependencies（优先不加）、Backward compatibility and migration、Non-goals、Risks。
3. `## 3. Acceptance and tests`：3–6 条 Acceptance criteria、每条对应的 tests that prove each（文件/用例/命令）、exact checks that must pass、manual/real-environment verification。
4. `## 4. Stop before changing anything`：investigation and planning only、Do not edit or write files、不装依赖、不跑格式化/生成器、不动 git、可做只读检查；报告完停下问是否开工；`A question or a comment on the plan is not confirmation`；确认后才 test-first 实现并跑检查。

- [ ] **Step 6: Run all three prompt test files**

Run: `cd dsh-hiss-plugins; node --test test/extend/init-prompt.test.js test/extend/fix-prompt.test.js test/extend/feat-prompt.test.js`
Expected: PASS。

- [ ] **Step 7: Commit**

```powershell
git add -- dsh-hiss-plugins/lib/extend/init-prompt.js dsh-hiss-plugins/lib/extend/fix-prompt.js dsh-hiss-plugins/lib/extend/feat-prompt.js dsh-hiss-plugins/test/extend/init-prompt.test.js dsh-hiss-plugins/test/extend/fix-prompt.test.js dsh-hiss-plugins/test/extend/feat-prompt.test.js
git commit -m "feat(extend): add the /feat planning prompt"
```

---

### Task 2: The merged host half

**Files:**
- Create: `dsh-hiss-plugins/lib/extend/index.js`
- Test: `dsh-hiss-plugins/test/extend/index.test.js`

**Interfaces:**
- Consumes: `buildInitPrompt` / `buildFixPrompt` / `buildFeatPrompt` from Task 1; `createUserMessage` from `@deepseek-ai/dsh-llm`.
- Produces: `name = "extend"`、`inject = ["commands"]`、`apply(ctx)`。
  - `/init`：无 `input`；source `{ kind: "init", form: "notice", summary: "Generate or update AGENTS.md" }`；成功文本 `Reading this project and writing AGENTS.md.`；参数错 `Usage: /init (no arguments)`。
  - `/fix`：`input: { hint: "[<symptom>]" }`；source `{ kind: "fix", form: "notice", summary: "Diagnose the root cause before fixing" }`；成功文本 `Investigating the root cause. I'll report before changing anything; confirm the fix after the report.`。
  - `/feat`：`input: { hint: "[<feature>]" }`；source `{ kind: "feat", form: "notice", summary: "Plan the feature before implementing" }`；成功文本 `Planning the feature. I'll report the plan and wait for confirmation before changing anything.`。
  - `/init` 通过 `ctx.inject(["workingDirectory"], (cwdCtx) => cwdCtx.commands.register(...))` 注册；`/fix`、`/feat` 在 `apply` 里直接注册。

- [ ] **Step 1: Write the failing host-half test**

`test/extend/index.test.js` 用 fake ctx：`commands.register` 收集定义，`inject(services, callback)` 在 `workingDirectory` 存在时用同一 ctx 调回调；`workingDirectory.ensure` 记录并返回 `"C:/ws"`。至少覆盖：

```js
test("the row declares only the commands service", () => {
	assert.equal(name, "extend");
	assert.deepEqual(inject, ["commands"]);
});

test("apply registers /init, /fix and /feat through one host half", () => {
	const { calls } = setup();
	assert.deepEqual(calls.commands.map((command) => command.name).sort(), ["feat", "fix", "init"]);
	const init = byName(calls, "init");
	const fix = byName(calls, "fix");
	const feat = byName(calls, "feat");
	assert.equal(init.input, undefined);
	assert.deepEqual(fix.input, { hint: "[<symptom>]" });
	assert.deepEqual(feat.input, { hint: "[<feature>]" });
});

test("a missing workingDirectory keeps /fix and /feat and drops only /init", () => {
	const { calls } = setup({ workingDirectory: false });
	assert.deepEqual(calls.commands.map((command) => command.name).sort(), ["feat", "fix"]);
	assert.deepEqual(calls.injected, [["workingDirectory"]]);
});
```

再加：init 裸调用走 `agent.followup`（source、文本、`ensure` 恰好一次且收到 invocation signal）；init 带参数返回 usage 且不查目录/不注入；init 查目录失败时 prompt 用 `undefined`、取消时 reject；fix 裸调用与 trim 后的 symptom；feat 裸调用与 trim 后的请求；缺少 `agent.followup` 时抛 `TypeError`。

- [ ] **Step 2: Run it and watch it fail**

Run: `cd dsh-hiss-plugins; node --test test/extend/index.test.js`
Expected: FAIL with `Cannot find module .../lib/extend/index.js`。

- [ ] **Step 3: Implement `lib/extend/index.js`**

`name = "extend"`、`inject = ["commands"]`。`apply(ctx)` 先注册 `/fix`、`/feat`（直接 `ctx.commands.register`），再 `ctx.inject(["workingDirectory"], (cwdCtx) => cwdCtx.commands.register({ name: "init", ... }))`。三个 handler 只做：取 `rawInput`、必要时 trim、`invocation.agent.followup(createUserMessage({ content: [{ type: "text", text: ... }], source: ... }))`、返回成功文本。`/init` 的 cwd 用 `cwdCtx.workingDirectory.ensure(invocation.agent, invocation.signal)`；非取消失败返回 `undefined`，取消则重新抛出。

- [ ] **Step 4: Run it and the full package suite**

Run: `cd dsh-hiss-plugins; node --test`
Expected: PASS（旧 init/fix 测试仍在，新 extend 测试加入）。

- [ ] **Step 5: Commit**

```powershell
git add -- dsh-hiss-plugins/lib/extend/index.js dsh-hiss-plugins/test/extend/index.test.js
git commit -m "feat(extend): register /init, /fix and /feat from one host half"
```

---

### Task 3: Switch the bundle to the merged row

**Files:**
- Modify: `dsh-hiss-plugins/package.json`
- Modify: `dsh-hiss-plugins/cordis.patch.yml`
- Modify: `dsh-hiss-plugins/test/manifest.test.js`
- Modify: `dsh-hiss-plugins/test/patch.test.js`
- Delete: `dsh-hiss-plugins/lib/init/`、`dsh-hiss-plugins/lib/fix/`、`dsh-hiss-plugins/test/init/`、`dsh-hiss-plugins/test/fix/`

**Interfaces:**
- Produces: `exports["./extend"] = "./lib/extend/index.js"`；`exports["./init"]` / `exports["./fix"]` 删除。
- Produces: `cordis.patch.yml` 的六条顶层行，包含 `- id: dsh-hiss-plugins-extend` / `name: 'dsh-hiss-plugins/extend'`。

- [ ] **Step 1: Update the manifest**

`package.json`：`version` → `4.0.0`；`description` 的 “six … (project-mcp, git-bash, superpowers, ponytail, init, fix)” → “five … (project-mcp, git-bash, superpowers, ponytail, extension commands)”；keywords 加 `feat`；`exports` 删 `"./init"`、`"./fix"`，在 `"./ponytail"` 后加 `"./extend": "./lib/extend/index.js"`。

- [ ] **Step 2: Update the bundle patch**

`cordis.patch.yml`：注释里的 “seven” → “six”、“six feature rows” → “five feature rows”；把 `dsh-hiss-plugins-init` 与 `dsh-hiss-plugins-fix` 两条行替换成：

```yaml
    - id: dsh-hiss-plugins-extend
      name: 'dsh-hiss-plugins/extend'
```

- [ ] **Step 3: Update the contract tests**

`test/manifest.test.js`：`FEATURES` → `["project-mcp", "gitbash", "superpowers", "ponytail", "extend"]`，注释 “six” → “five”。
`test/patch.test.js`：标题 `exactly seven` → `exactly six`；`rows.length` 7 → 6；feature 循环列表改五项；标题 “carrier row and the six feature rows” → “five”。

- [ ] **Step 4: Delete the old feature directories**

```powershell
git rm -r -- dsh-hiss-plugins/lib/init dsh-hiss-plugins/lib/fix dsh-hiss-plugins/test/init dsh-hiss-plugins/test/fix
```

- [ ] **Step 5: Run the full package suite**

Run: `cd dsh-hiss-plugins; node --test`
Expected: PASS；不再有 init/fix 用例，extend 用例全过。再跑 `cd ..; pnpm test` 确认 tag 解析测试也过。

- [ ] **Step 6: Prove the old contract is gone**

Run: `Select-String -Path dsh-hiss-plugins\package.json,dsh-hiss-plugins\cordis.patch.yml -Pattern "\./init|\./fix|dsh-hiss-plugins-init|dsh-hiss-plugins-fix"`
Expected: 没有匹配。`package.json` 的 keywords 里仍可保留 `init`/`fix`（命令还在），这里只查导出子路径与行 id。

- [ ] **Step 7: Commit**

```powershell
git add -A -- dsh-hiss-plugins/package.json dsh-hiss-plugins/cordis.patch.yml dsh-hiss-plugins/test/manifest.test.js dsh-hiss-plugins/test/patch.test.js
git commit -m "feat!: replace the init and fix rows with one extension-command row"
```

---

### Task 4: The browser half and dictionaries

**Files:**
- Modify: `dsh-hiss-plugins/lib/client.js`
- Modify: `dsh-hiss-plugins/locale/zh.json`
- Modify: `dsh-hiss-plugins/locale/en.json`
- Modify: `dsh-hiss-plugins/test/client.test.js`

**Interfaces:**
- Produces: `FEATURES` 五项，最后一项 `{ key: "extend", moduleName: "dsh-hiss-plugins/extend", description: "featureExtendDescription" }`。
- Produces: `featureExtendDescription`（zh：`宿主扩展命令：/init、/fix、/feat`；en：`host extension commands: /init, /fix and /feat`）。

- [ ] **Step 1: Update `lib/client.js`**

`FEATURES` 删 `init` / `fix` 两项，加 `extend`；`zh` / `en` 字典删 `featureInitDescription` / `featureFixDescription`，在 `featurePonytailDescription` 后加 `featureExtendDescription`。

- [ ] **Step 2: Update the locale files**

`locale/zh.json` 与 `locale/en.json`：`meta.description` 改五个功能（列出 project-mcp、git-bash、superpowers、ponytail、extension commands）；删两条旧 key，加 `featureExtendDescription`。两份文件必须与 `lib/client.js` 的内联字典逐字一致（`test/client.test.js` 会比对）。

- [ ] **Step 3: Update `test/client.test.js`**

`FEATURE_KEYS` 改五项；`ROWS` 用一条 `hiss-extend`（`moduleName: \`${PACKAGE_ID}/extend\``、`patchId: "dsh-hiss-plugins-extend"`）替换 init/fix；`MAPPED` 同样五项；`setEnabled` 用例把 `hiss-fix` 换成 `hiss-extend`；英文/中文 copy 断言用新的 extend 描述；标题 “six feature keys” → “five”；顺手把文件顶部 “The eight feature rows” 与 `MAPPED` 上方 “six features” 的注释改对。**不要动第 561 行的 `length, 6`**——那是 MCP 工具开关数，不是功能数。

- [ ] **Step 4: Run the browser-half tests**

Run: `cd dsh-hiss-plugins; node --test test/client.test.js`
Expected: PASS；字典同步测试通过。

- [ ] **Step 5: Commit**

```powershell
git add -- dsh-hiss-plugins/lib/client.js dsh-hiss-plugins/locale/zh.json dsh-hiss-plugins/locale/en.json dsh-hiss-plugins/test/client.test.js
git commit -m "feat(client): show one extension-command switch"
```

---

### Task 5: Documentation

**Files:**
- Modify: `AGENTS.md`
- Modify: `README.md`
- Modify: `dsh-hiss-plugins/README.md`
- Modify: `docs/superpowers/specs/2026-12-14-extension-commands-design.md`（状态改为“已实现”可选）

**Interfaces:**
- Produces: 文档里的功能表、行表、目录树、发布 tag 与版本号全部是五个功能 / 六条行 / 4.0.0。

- [ ] **Step 1: Update AGENTS.md**

`六个功能` → `五个功能`；`七行` / `七条` → `六行` / `六条`；`v3.0.2` → `v4.0.0`；仓库地图把 `lib/init/`、`lib/fix/` 两行换成 `lib/extend/`（三个 prompt + 一个接缝）；§1 功能与宿主 peer 的对应把 `init` / `fix` 两项合成 `extend`（`dsh-llm` 的 `createUserMessage`，另用 `commands`，`/init` 另用可选的 `workingDirectory`）；§2.1 表删两条旧行、加 `dsh-hiss-plugins-extend`；§1 测试目录说明改为五个 `<feature>/`；§2.3 的命令列表补 `/feat`；§4 纯逻辑模块列表把两个 prompt 换成三个；§7 发布 tag 改 4.0.0。

- [ ] **Step 2: Update README.md**

顶部 “六个可以单独开关的功能” → “五个”；包表改 v4.0.0 / 六条行 / 五个功能；功能表把 init、fix 两行合并为一行 `extend`（`/init`、`/fix`、`/feat`）；加一条 4.0.0 历史说明（init 与 fix 合并为扩展命令，旧子路径与行 id 移除）；安装说明 “七条行” → “六条行”；发布 tag 3.0.2 → 4.0.0。

- [ ] **Step 3: Update the package README**

标题下描述改五个功能；`## 七条行与六个开关` → `## 六条行与五个开关`；行表合并；`功能：init` 与 `功能：fix` 两节改为 `## 功能：extend（/init、/fix、/feat）`，三个子节分别保留原行为并新增 `/feat` 的“先方案、后确认、再实现”；目录树 `lib/init/`、`lib/fix/` 换成 `lib/extend/`，`test/` 目录数改五个；发布 tag 改 4.0.0。

- [ ] **Step 4: Run the full suite once more**

Run: `pnpm test`
Expected: PASS。

- [ ] **Step 5: Commit**

```powershell
git add -- AGENTS.md README.md dsh-hiss-plugins/README.md docs/superpowers
git commit -m "docs: document the extension-command feature"
```

---

### Task 6: Verification

- [ ] **Step 1: Frozen install and full tests**

Run: `pnpm install --frozen-lockfile; pnpm test`
Expected: lockfile up to date；全部测试 PASS（没有 fail）。

- [ ] **Step 2: Release-tag resolution**

Run: `node scripts/resolve-tag.mjs dsh-hiss-plugins@4.0.0`
Expected: `version=4.0.0`。

- [ ] **Step 3: Real install + real boot smoke**

Run: `node scripts/smoke-profile.mjs`
Expected: `all checks passed`；打包版本是 4.0.0；真实 dsh 启动 exit 0，无 loader 导入失败；真实会话仍能挂 `.mcp.json` 的 MCP server。

- [ ] **Step 4: Compose the web profile**

Run: `dsh --profile web --dump-config`
Expected: exit 0；无 `skipping profile bundle` / `incompatible`；只有 `dsh-hiss-plugins-extend`，没有 `dsh-hiss-plugins-init` / `-fix`。

- [ ] **Step 5: Report**

给出测试与 smoke 的实际输出、版本 4.0.0、用户需要重启 `dsh web` 才能看到新行；不要声称浏览器标签已验证，除非真的看过。
