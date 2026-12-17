# AGENTS.md

> pnpm 单仓，只发布 `dsh-hiss-plugins/`（npm `dsh-hiss-plugins`）。当前 v5.2.0：**五条顶层行、四个功能开关**。运行时保持 ESM、纯 JS + JSDoc、TAB 缩进、双引号、分号、import 显式 `.js`、LF。

## 检查

- 安装：根目录 `pnpm install`。Node 24.22.3+ / 26.13.1+，pnpm 12.3.4。
- 全量：`pnpm test`（包内全部 `node:test` + tag 解析测试）。
- 沙箱内若 `pnpm test` 报 `spawn EPERM`，在包目录跑 `node --test-isolation=none --test`。
- 上游锁：`pnpm check:upstream`（离线）；真实安装冒烟：`pnpm smoke`（需网络、pnpm、dsh）。
- 本仓没有 lint / format / typecheck / build 脚本。

## 地图

| 路径 | 作用 |
|---|---|
| `dsh-hiss-plugins/lib/index.js` | 载体行：规则 store/prompt、设置路由、随包 CodeGraph MCP/引导与自动初始化；另注册始终可用的 `/workflow` 控制/迁移命令 |
| `dsh-hiss-plugins/lib/gitbash/` | Windows Git Bash 执行器、解析逻辑与宿主 `bash` 工具 |
| `dsh-hiss-plugins/lib/workflow/` | 统一工作流：`policy.js` 三级分流与提示、`skills.js` + `upstream/` + `openspec-skills/` 技能包、`openspec-skills.js` 内置 OpenSpec 技能装载、`project-skills.js` 项目级冲突技能自动备份、`link.js` 可选 extend 联动、`openspec-cli.js` 随包 CLI、`index.js` 行接缝、`control.js` 载体 `/workflow` 命令、`migration.js` 迁移协议 |
| `dsh-hiss-plugins/lib/extend/` | `/init`、`/fix`、`/feat`、`/review` 宿主命令，以及用户专用的 `simplify` runtime 技能；`/fix`、`/feat` 在调用时检查 workflow 链接 |
| `dsh-hiss-plugins/lib/codegraph/` | 随包 CodeGraph 可执行文件解析（`cli.js`）、MCP 管理器/直连挂载、冲突回退命名空间与工作区引导（`index.js`） |
| `dsh-hiss-plugins/lib/ponytail/` | 内置 6 个 Ponytail 技能、等级命令与常驻提示，不参与 workflow |
| `dsh-hiss-plugins/lib/skill-file.js` | 内置技能 `SKILL.md` frontmatter 解析（单行与折叠描述） |
| `dsh-hiss-plugins/lib/setup/` | 设置/规则、自动初始化；OpenSpec 初始化要求 workflow 活跃，命令来自随包 CLI |
| `dsh-hiss-plugins/lib/client.js` | 手写 lazy-CJS 浏览器半：四功能开关、设置页、命令回显/隐藏 |
| `dsh-hiss-plugins/vendor/openspec/` | 官方未修改的 `@fission-ai/openspec@2.4.1` 与依赖闭包，只由子进程执行 |
| `dsh-hiss-plugins/upstream.lock.json` | OpenSpec 版本/树摘要、Superpowers 提交/保留技能/摘要 |
| `dsh-hiss-plugins/THIRD_PARTY_NOTICES.md` | 随包依赖许可清单 |
| `scripts/sync-upstream.mjs` | 唯一联网同步入口与离线 `--check` |

## 顶层行与开关

`cordis.patch.yml` 是五条顶层行，绝不包进 `cordis:group`：插件管理器只能寻址父级为 profile include 的顶层行。插件开关按行 `id` 持久化，`name` 必须逐字等于真实导出。

| 行 id | 模块 | 默认 |
|---|---|---|
| `dsh-hiss-plugins` | `dsh-hiss-plugins` | 开 |
| `dsh-hiss-plugins-gitbash` | `dsh-hiss-plugins/gitbash` | 仅 Windows，其余 `!!js` 禁用 |
| `dsh-hiss-plugins-workflow` | `dsh-hiss-plugins/workflow` | 开 |
| `dsh-hiss-plugins-ponytail` | `dsh-hiss-plugins/ponytail` | 开 |
| `dsh-hiss-plugins-extend` | `dsh-hiss-plugins/extend` | 开 |

v5.1.0 已删旧行 `dsh-hiss-plugins-superpowers`、`dsh-hiss-plugins-openspec` 及导出 `./superpowers`、`./openspec`。不要恢复：用户状态合并不了，升级说明要求删除旧覆盖并手动关闭新 workflow（默认开）。旧产物不自动迁移/删除。

### 不变量

1. 五条行保持顶层、唯一 id、真实导出的 name；功能开关是四个。
2. `package.json` 的 `files` 必须包含 `lib/`、`locale/`、`vendor/`、`upstream.lock.json`、`THIRD_PARTY_NOTICES.md`、patch、README、LICENSE、icon。vendor 的 `node_modules` 被 `.gitignore` 显式放行；npm pack 也实际包含它。
3. `@deepseek-ai/*` 只在 peerDependencies（`^0.3.0-rc.1`）与 devDependencies（精确 `0.3.0-rc.1`），绝不在 dependencies。随包 OpenSpec 不进入宿主模块图；唯一非宿主直接运行时依赖是固定 `1.6.7` 的 `@colbymchenry/codegraph`，只从插件依赖树解析平台包并由子进程运行。
4. `lib/workflow/index.js` 导出 `name = "workflow"`、`inject = ["commands", "skills", "systemPrompt"]`、`apply`。runtime 技能覆盖全部 15 个用户级 Superpowers 技能并注册 13 个内置 OpenSpec 2.4.1 技能；`lib/ponytail/index.js` 另注册 6 个内置 Ponytail 技能。项目级技能优先于 runtime，因此冲突的 Superpowers/`openspec*`/`hiss-workflow` 由 `project-skills.js` 在激活/新会话时移入项目备份；运行前已存在的 agent 通过可选 `agents.list()` 一并清理。
5. `/fix`、`/feat` 留在 extend；仅 workflow 活跃时通过 `lib/workflow/link.js` 使用统一 prompt，关闭后恢复独立提示。不要将二者移出 extend。
6. `/init`、`/review`、`/simplify`、`/ponytail` 不属于 workflow；`/simplify` 仅用户可调用，由 extend 通过可选 `skills` 注入注册，不注册宿主命令。
7. 浏览器半仍为手写 lazy-CJS，模块 id `dsh-hiss-plugins`，导出 `apply/inject` 形状不变。

## workflow 规则

- 三级：Direct（局部明确，不改持久文件）、Focused（单模块有界任务，对话方案）、Full change（外部契约/数据/迁移/跨模块/安全权限/高不确定性/用户明确要求，OpenSpec 独占规划产物）。
- 判断模型完成，不增加分类器/状态。默认轻路径，证据升级并复用调查；持久 OpenSpec 产物不得静默丢弃。
- OpenSpec 独占规划时禁止同时写 `docs/superpowers/specs|plans` 或执行账本。工程技能只做方法，简单任务不加载重型流程。
- `policy.js` 是提示唯一来源；`skills.js` 注册 `hiss-workflow`、5 个被替代规划链名称、10 个原样保留技能（覆盖当前用户级 Superpowers 全部 15 个名称）及 13 个内置 OpenSpec 技能。Superpowers 上游副本在 `lib/workflow/upstream/`；OpenSpec 技能由随包 CLI 模板生成到 `lib/workflow/openspec-skills/`，注册正文前置随包 CLI 命令前缀说明；`lib/ponytail/skills/` 为 6 个 Ponytail v4.9.0 原样副本。
- `openspec-cli.js` 只解析 `vendor/openspec/bin/openspec.js` 与构造固定参数命令；不查 PATH、不安装全局 CLI。CLI 只由子进程执行，不导入宿主。
- 自动初始化 OpenSpec：`node <bundled> init --tools none --no-animation --scope project`，不生成项目级技能副本，且要求 workflow 链接活跃；CodeGraph 仍归载体行。
- CodeGraph：`lib/codegraph/cli.js` 只从插件自己的 `@colbymchenry/codegraph` 依赖定位平台可执行文件，不查 PATH、不用全局 `codegraph`、不触发自愈下载；`applyCodegraph` 在载体行注册 `codegraph` MCP（被外部占用时回退 `codegraph_bundled`），无 `mcpManager` 时直连 `dsh-mcp-client`，失败只告警不崩溃且不回退外部。自动初始化使用 `codegraphCommand(["init", "-y"])`。
- `/openspec` 显式选择完整流程；`/feat`、`/fix` 只在 workflow 活跃时联动，仍保留规划/诊断轮次不写产品代码的确认门槛。

## `/workflow` 命令

- `/workflow [status]` 查行状态；`/workflow on|off` 经宿主 `pluginManager.listPlugins()` 找 `dsh-hiss-plugins/workflow` 行并调用 `setPluginEnabled(entryId, enabled)`，按 `application` 如实报告 applied / restart-required / 错误。命令必须注册在载体行，不能放 workflow 行，否则关闭后无法再开。
- `/workflow on` 在持久化前清理当前会话项目级冲突技能并报告数量/备份；workflow 行 apply 通过可选 `agents.list()` 清理已有 agent 项目，并监听 `agent/created`。`project-skills.js` 只处理 `.agents/skills`、`.dsh/skills` 的直接条目（目录需含 `SKILL.md`，或平铺 `.md`），匹配 15 个 Superpowers 名称、`openspec`/`openspec-*`、`hiss-workflow`，原样移到 `.dsh-hiss-plugins/migration-backup/<UTC-timestamp>/<原相对路径>`，不覆盖、不动无关技能。
- `/workflow migrate` 是只读预览：解析 cwd 后由 `migration.js` 生成模型指令，盘点 `openspec/`、`docs/superpowers/specs|plans`、`.superpowers/`、项目级 `.agents/skills` / `.dsh/skills` 与 AGENTS 引用，不改文件。
- `/workflow migrate --apply` 是显式授权迁移：原文件先备份到项目内 `.dsh-hiss-plugins/migration-backup/<UTC-timestamp>/`，已有 OpenSpec 权威不得覆盖/删除，活跃 Superpowers 文档按 OpenSpec 工作流转换，只移动冲突项目级技能，不提交。
- `/workflow` 迁移 source kind 是 `workflow-migrate`；浏览器半 ECHOED_COMMANDS 含 `workflow`、COMMAND_PROMPT_SOURCES 含 `workflow-migrate`。

## 上游同步

`upstream.lock.json` 固定 OpenSpec 版本 + vendor 树 SHA-256 + 内置 OpenSpec 技能树 SHA-256、Superpowers 提交 + 保留技能目录 SHA-256。`scripts/sync-upstream.mjs --check` 离线核验。升级只能走 `sync-upstream.mjs openspec <exact-version>`（同时从新随包模板重新生成内置 OpenSpec 技能并更新摘要）或 `sync-upstream.mjs superpowers <git-ref>`，审阅 diff 并跑测试；运行时绝不联网更新。

被替代的 `using-superpowers`、`brainstorming`、`writing-plans`、`executing-plans`、`subagent-driven-development` 是插件自有正文，不放进 Superpowers 快照。同步只更新锁文件列出的 10 个原样技能；规划策略变化需人工判断。修改 vendor 任一文件后必须重新生成锁摘要并更新 notices，不得手改版本逃避 `--check`。

`lib/ponytail/skills/` 是上游 Ponytail v4.9.0 原样副本，`lib/ponytail/ponytail-NOTICE.md` 固定来源与许可；`lib/workflow/openspec-skills/` 从固定 OpenSpec CLI 模板生成，`lib/workflow/openspec-skills-NOTICE.md` 固定来源与许可。`lib/extend/simplify-skill.js` 改编自随包外部的 Legend Skills `simplify`（MIT）；`lib/extend/simplify-NOTICE.md` 固定来源、提交与许可正文。这些记录不进入 `upstream.lock.json`（OpenSpec 生成技能树摘要除外）或 `sync-upstream` 技能快照。

## 测试与陷阱

- `test/workflow/*`：三级分流/确认提示、随包 CLI 无 PATH 可运行、Superpowers 与 13 个内置 OpenSpec 技能注册、可选 link、`/workflow` 启停与迁移协议。
- `test/ponytail/index.test.js`：6 个内置 Ponytail 技能注册、`/ponytail` 从注册表加载、等级与提示契约。
- `test/codegraph/*`：随包 CodeGraph 解析在空 PATH 下可运行、缺失平台诊断、MCP 管理器注册/直连通路/冲突回退命名空间、引导文本与随包 init 命令。
- `test/workflow/project-skills.test.js`：项目级目录/平铺技能备份、保留无关技能、唯一备份目录、cwd 找项目根；`index.test.js` 与 `control.test.js` 验证激活和 `/workflow on` 自动清理。
- `test/extend/workflow-link.test.js`：/feat /fix 联动与关闭回退、/review 与 /simplify 独立；`test/extend/simplify-skill.test.js` 守技能正文、调用范围、四类清理边界和许可记录。
- `test/upstream-lock.test.js`：版本、锁检查、打包文件列表。`test/manifest.test.js`、`test/patch.test.js`、`test/client.test.js` 守四功能五顶层行、导出和浏览器字典。
- setup 测试默认注册临时 workflow link；关闭链接的显式测试断言 OpenSpec 初始化不运行而 CodeGraph 仍运行。
- 纯逻辑（policy/skills/cli 路径/plan）零宿主导入；`lib/*/index.js` 只做接缝。真实主机 `ctx.skills.register` 与 `ctx.shell` 未被单元测试完全模拟；发布前做真实 DSH 验证。
- 不承诺技能强制拦截文件写入；用户/项目级技能优先级、模型误判和旧产物是文档化的边界。

## 发布

- 版本策略：大变动只升次版本号（`5.1.0 → 5.2.0`，依次递增，不因大变动跳到 `6.0.0`）；修复和小改动升补丁号。减缓版本号增长，发布前同步 README、测试与 `package.json`。
- 版本由 `dsh-hiss-plugins/package.json` 决定；tag 必须逐字匹配，CI 在 Windows 跑测试后 npm trusted publishing。
- 提交用 Conventional Commits（英文）。
- 发布前运行离线全量测试、`pnpm check:upstream` 与真实 `pnpm smoke`；未验证的事项如实说明。
