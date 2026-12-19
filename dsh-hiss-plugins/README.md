# dsh-hiss-plugins

一个 DeepSeek Harness **bundle 插件**（v5.2.1）。安装一个包得到四个可开关功能：**git-bash**、**workflow**（统一 Superpowers 方法、内置 OpenSpec 技能、OpenSpec 规格流程与随包固定 CLI）、**ponytail**（内置 6 个技能）、**extend**（`/init`、`/fix`、`/feat`、`/review`、`/simplify`）。另有一个载体行提供 `/workflow` 控制与迁移命令、管理标签、设置页、项目初始化模式、随包 CodeGraph MCP 与插件规则。

## 五条顶层行、四个功能开关

`cordis.patch.yml` 只插入顶层行；不要包进 `cordis:group`，否则插件管理器无法提供开关。

| 行 id | 模块 | 作用 |
|---|---|---|
| `dsh-hiss-plugins` | `dsh-hiss-plugins` | 载体：浏览器半、规则与设置路由、随包 CodeGraph MCP、引导与项目初始化 |
| `dsh-hiss-plugins-gitbash` | `dsh-hiss-plugins/gitbash` | Windows 上接入 Git Bash（非 Windows 默认禁用） |
| `dsh-hiss-plugins-workflow` | `dsh-hiss-plugins/workflow` | 统一工作流、Superpowers 与 OpenSpec runtime 技能包、`/openspec`、OpenSpec 初始化许可、可选 extend 联动 |
| `dsh-hiss-plugins-ponytail` | `dsh-hiss-plugins/ponytail` | 内置 6 个 Ponytail runtime 技能、提示段与 `/ponytail` 等级命令 |
| `dsh-hiss-plugins-extend` | `dsh-hiss-plugins/extend` | `/init`、`/fix`、`/feat`、`/review`、`/simplify` |

v5.1.0 将旧的 `dsh-hiss-plugins-superpowers` 与 `dsh-hiss-plugins-openspec` 两行合并为 `dsh-hiss-plugins-workflow`，移除 `./superpowers`、`./openspec` 导出。旧 profile 覆盖已找不到目标行：升级后应删除这两条覆盖；原先关闭任一旧行的用户应关闭新的 workflow 开关（默认开启）。旧开关状态不自动迁移。

v5.2.0 将 6 个 Ponytail 技能与完整 13 个 OpenSpec 技能内置为 runtime 技能，并固定 `@colbymchenry/codegraph@1.6.7` 为直接依赖：载体行用随包 CodeGraph 注册 MCP 与自动初始化，不再依赖外部 CodeGraph。

v5.2.1 将 OpenSpec 与 CodeGraph 的两个初始化开关合并为 `initMode`（`always` / `smart` / `off`），设置页显示为“初始化：总是 / 智能 / 关闭”；`smart` 由模型按任务决定是否运行随包初始化，`always` 保留后台自动初始化，`off` 仅允许用户显式触发。

## workflow：按任务复杂度选择流程

workflow 行提供 `workflow:adoption` 提示、`hiss-workflow` 技能、5 个被整合版本替代的规划链技能、10 个原样保留的 Superpowers 上游技能（覆盖全部 15 个 Superpowers 名称），以及从固定 OpenSpec 2.4.1 模板生成的完整 13 个 OpenSpec 技能：`openspec`、`openspec-explore`、`openspec-propose`、`openspec-new-change`、`openspec-continue-change`、`openspec-ff-change`、`openspec-update-change`、`openspec-apply-change`、`openspec-verify-change`、`openspec-sync-specs`、`openspec-archive-change`、`openspec-bulk-archive-change`、`openspec-onboard`。每个 OpenSpec 技能正文都带随包 CLI 的绝对命令前缀说明，示例中的 `openspec ...` 必须替换为该前缀，不查 `PATH`、不安装全局 CLI；`openspec` 主技能的 `references/*` 随技能目录提供。runtime 技能在用户级技能之前解析，因此这些用户级同名技能均解析为插件版本；项目级同名技能仍可按 DSH 优先级覆盖。

workflow 行激活时，会自动把项目级 `.agents/skills`、`.dsh/skills` 中属于当前 Superpowers 15 个名称、`openspec`/`openspec-*` 或 `hiss-workflow` 的技能条目（目录包需含 `SKILL.md`，也处理顶层 `.md`）原样移动到项目内 `.dsh-hiss-plugins/migration-backup/<UTC-timestamp>/`，保留原相对路径；不覆盖已有备份、不动无关技能、不删除备份。`/workflow on` 在启用前先清理当前会话项目；插件激活时清理已有 agent 的项目并监听 `agent/created` 继续处理新会话。

模型先判断任务本身的风险和耦合，而不是按文件数或行数决定：

- **Direct**：明确、局部、易回退；直接改并跑最相关检查，不写规格或计划。
- **Focused**：单一模块内有范围的小功能或缺陷；对话里给最小方案，按需 TDD/排障，不创建持久文档。
- **Full change**：改外部契约、公共 API/CLI/配置、持久数据/迁移、跨模块或安全/权限/并发风险，或用户明确要求规格/计划；只有这里使用 OpenSpec 的 proposal/spec/design/tasks 并独占规划产物。

轻路径是默认，发现完整流程触发条件时升级并复用已有调查。进入完整流程后，不再创建 `docs/superpowers/specs` 或 `docs/superpowers/plans`，同一变更只有一套规划产物。实现仍遵循最小充分改动，避免投机抽象、额外依赖和无收益配置。

### 随包 OpenSpec CLI

`vendor/openspec/` 直接包含官方未修改的 `@fission-ai/openspec@2.4.1` 及固定依赖闭包；`upstream.lock.json` 记录版本与树摘要，`THIRD_PARTY_NOTICES.md` 列明许可。插件只通过子进程调用 `vendor/openspec/bin/openspec.js`，不导入宿主模块图，不查 `PATH`，不需要全局安装或联网。

- `/openspec [request]` 显式选择完整流程，统一提示中携带随包 CLI 的绝对命令；OpenSpec 技能提供各阶段的详细操作说明，`hiss-workflow` 仍是统一分级与所有权入口。
- OpenSpec 初始化使用同一入口和 `--tools none --no-animation --scope project`，不再生成项目级 `openspec-*` 副本；只有 workflow 行活跃时才可能运行：`always` 在后台自动初始化，`smart` 仅在完整规格流程或明确请求时由模型决定。它不属于旧的两框架开关。
- `extend` 仍注册 `/feat`、`/fix`。workflow 行活跃时，extend 在每次调用时通过可选运行期链接把请求交给统一分级与确认规则；workflow 不在时，两命令使用原独立提示。`/init`、`/review` 和仅用户可调用的原生技能 `/simplify` 不参与联动。

### 随包 CodeGraph

插件把 `@colbymchenry/codegraph@1.6.7` 作为直接依赖，安装时由包管理器带入匹配平台的 bundle（如 `@colbymchenry/codegraph-win32-x64`）。解析代码在 `lib/codegraph/cli.js`：只从插件自己的依赖树定位平台可执行文件与参数，不查 `PATH`、不调用全局 `codegraph`、不触发 CodeGraph 的网络自愈下载；平台包缺失时给出明确错误，不回退到外部安装。

载体行激活时自动挂载随包 CodeGraph MCP server（`serve --mcp --no-telemetry`）：有 `mcpManager` 时通过 `ctx.mcpManager.register("codegraph", …)` 注册，没有管理器时直接用 `@deepseek-ai/dsh-mcp-client` 挂载；工具命名空间为 `mcp__codegraph__codegraph_explore`。若外部配置已占用 `codegraph`，改为注册随包服务器到 `codegraph_bundled`，不启动外部 CodeGraph，引导会指向实际可用的 `mcp__codegraph_bundled__codegraph_explore`。

`codegraph:guidance` 提示段把当前会话工作区作为 `projectPath` 传给模型，只描述随包工具、实际命名空间与 `projectPath` 要求，不再无条件要求模型初始化索引。是否需要初始化由载体行的 `initMode` 模式指引统一决定：`always` 沿用沙箱、跨进程锁与后台执行，`smart` 由模型按任务通过普通 shell 运行随包 `init -y`，`off` 不主动初始化。外部 CodeGraph 的全局安装或 MCP 配置不会被插件修改；名称冲突时外部服务器可能仍在别处可见，但插件自身只使用随包服务器并把引导指向它。

### 同步上游更新

网络只出现在开发期脚本，运行中的 DSH 不自动下载或升级：

```powershell
node scripts/sync-upstream.mjs --check
node scripts/sync-upstream.mjs openspec 2.4.1
node scripts/sync-upstream.mjs superpowers <git-ref>
```

`--check` 离线核对锁文件、版本、随包与快照文件摘要，包括内置 OpenSpec 技能树。`openspec` 用 npm 在临时目录解出精确版本与依赖闭包，禁止生命周期脚本，替换后从新随包模板重新生成 `lib/workflow/openspec-skills/` 并更新摘要，再要求人工审阅 diff 并跑测试。`superpowers` 只更新锁文件中列出的原样保留工程技能；被整合版本替代的规划技能不自动复制，需要人工评估上游变化。锁文件默认固定 Superpowers 提交 `522986dabe61efd8bee711a6ffe30df679cf6195` 与 OpenSpec `2.4.1`。内置技能署名见 `lib/workflow/openspec-skills-NOTICE.md` 与 `lib/ponytail/ponytail-NOTICE.md`。

## extend 命令

- `/init`：读项目并生成或更新 `AGENTS.md`；不接受参数。
- `/fix [symptom]`：先诊断、给证据与最小修复，用户明确确认后才实施；workflow 活跃时先分级，轻任务不写持久计划。
- `/feat [feature]`：先规划、等明确确认；workflow 活跃时 Direct/Focused 只在对话里给简短方案，完整变更走 OpenSpec；workflow 不活跃时保留独立规划提示。
- `/review [target]`：只读审查并报告；不修改文件，不创建规格或计划。
- `/simplify [target or focus]`：由 extend 的可选 `skills` 注入注册为仅用户可调用的 runtime 技能，走 DSH 原生 `/技能名` 调用，不注册同名宿主命令。精炼中英文文字、统一术语并简化代码和测试，保留含义、行为、公共契约和有意义的覆盖。不带参数时处理当前任务及其直接相关文件，不作无提示的全仓清理；目标或术语不明确时先询问。规则改编自 [Legend Skills 的 simplify](https://github.com/legendapp/legend-skills)，MIT 许可与固定版本见包内 `lib/extend/simplify-NOTICE.md`。

## `/workflow` 控制与迁移命令

`/workflow` 由载体行注册，因此关闭 workflow 后命令仍在，可以再次开启。宿主 profile 需要 `pluginManager` 与 `workingDirectory` 服务（标准 DSH 配置具备）。

- `/workflow status`（或不带参数）：报告 workflow 行当前状态。
- `/workflow off` / `/workflow on`：通过宿主 `pluginManager.setPluginEnabled` 持久化启用状态，与 Plugins 页开关等价；profile 带 HMR 时立即生效，否则如实返回需要重启。`/workflow on` 会先清理当前会话项目中的冲突项目级技能并在结果中报告数量和备份路径。关闭后 workflow 的提示、runtime 技能、`/openspec` 和 OpenSpec 的后台及模型主动初始化许可一起撤下；`/workflow` 本身、`/workflow on` 与 extend 的独立命令保留，用户仍可显式运行随包 CLI。
- `/workflow migrate`：**只读预览**。交给模型一个迁移协议，盘点 `openspec/`、`docs/superpowers/specs`、`docs/superpowers/plans`、`.superpowers/`、项目级 `.agents/skills` / `.dsh/skills` 和 `AGENTS.md` 引用；提出逐项处置、目标路径、冲突和待确认问题，不修改文件。
- `/workflow migrate --apply`：执行用户显式确认的迁移。先把要移动的原文件备份到项目内 `.dsh-hiss-plugins/migration-backup/<UTC-timestamp>/`，再把活跃 Superpowers 规格/计划按 OpenSpec 工作流转为变更产物；已有 OpenSpec 内容保持权威，不覆盖、不删除；仅把冲突的项目级规划技能与旧 `openspec-*` 技能移入备份，不动无关技能；不提交 git。遇到无法判断的冲突会停下报告，留给用户决定。

迁移由模型使用普通文件工具和随包 CLI 执行，不是确定性的文档转换器。执行前先看预览并保持工作区可回退；备份目录不会自动删除。

## git-bash 与 ponytail

git-bash 行在 Windows 上解析真正的 Git for Windows `bash.exe`（`DSH_GIT_BASH` 优先，其次 Git 安装根与标准位置），在自己的 realm 中注册执行器和宿主 `bash` 工具，不替换 PowerShell。非 Windows 默认禁用。

ponytail 行内置上游 v4.9.0 的 6 个技能（`ponytail`、`ponytail-review`、`ponytail-audit`、`ponytail-debt`、`ponytail-gain`、`ponytail-help`），随行注册为 runtime 技能，无需用户级安装；同时提供按 agent 的 `/ponytail lite|full|ultra|off` 等级与随等级变化的常驻提示。`/ponytail` 仍通过 `ctx.skills.get("ponytail")` 加载胜出技能（项目级同名副本可覆盖内置版本）；它在自身行里使用 `skills` 服务，和 workflow 的 runtime 技能包互不控制。

## 设置与规则

Settings 页的 `dsh-hiss-plugins` 一节用一个控件选择项目初始化方式（中文：初始化：总是/智能/关闭；英文：Initialization: Always/Smart/Off），保存到 `~/.dsh/hiss-plugins.json` 的 `initMode`，并读取/保存 `~/.dsh/hiss-rules.json` 中的全局/项目规则。规则由插件注入 `hiss-rules:global`（order 6）和 `hiss-rules:project`（order 7），不写 `AGENTS.md`。保存后，后续模型回合和新会话按新模式执行，无需重启；已经运行的后台初始化可以完成。

`initMode` 只有三种值：

- `always`（总是）：新会话打开缺少产物的可写项目时，载体行在后台用随包 CLI 初始化 `.codegraph`，并在 workflow 行活跃时初始化 `openspec`。沿用会话沙箱、只读跳过、跨进程项目锁、后台不阻塞与失败只记日志；此模式不要求模型自行决定初始化。
- `smart`（智能）：插件不启动后台初始化。系统提示把该设置作为用户的一次性授权，让模型按当前任务分别决定两个工具，无需再次询问。CodeGraph 只在缺少 `.codegraph` 且任务确实需要代码结构探索时考虑，简单局部修改跳过；OpenSpec 只在 workflow 行活跃、缺少 `openspec`，且任务进入完整规格流程或明确请求 OpenSpec 时初始化，Direct/Focused 不初始化。模型在项目根目录通过普通 shell 直接运行随包命令，沿用会话沙箱；只读会话跳过，不绕过沙箱、不安装全局 CLI。初始化失败时继续任务并报告，同一任务内不反复重试。
- `off`（关闭）：不后台初始化，也不指导模型主动初始化；用户明确要求时仍可运行随包初始化。缺省、损坏或无法识别的设置都读取为 `off`。

旧配置只在读取时迁移，不改写原文件：`autoInitOpenspec` 与 `autoInitCodegraph` 都为 `true` 时读取为 `always`，其他旧组合（包括只开一项）读取为 `off`；文件里同时有合法 `initMode` 时以新值为准。下次通过设置页或设置路由保存时只写入 `initMode`。旧版本不识别该字段，回退后会按两个旧开关均关闭处理，需要重新开启旧开关。

`smart` 中模型触发的初始化是普通 shell 命令，不受 `always` 后台运行器跨进程锁保护；这是有意的简化，后台自动初始化的锁与保障不变。

## 已知边界

- DSH 的技能优先级是项目级高于插件 runtime、runtime 高于用户级。插件内置的 Superpowers、OpenSpec、Ponytail runtime 技能覆盖同名用户级副本；项目目录里另放的同名技能仍不能被 runtime 覆盖（OpenSpec 旧项目副本由 `project-skills.js` 备份移走）。
- `/simplify` 遵循同一优先级：项目级同名技能可以覆盖插件 runtime 版本，同名宿主命令也优先；其清理规则是模型指令，不是强制检查或确定性改写器。
- 这些是模型指令与技能注册层面的编排，不是文件系统强制拦截；模型仍可能误判复杂度或写出额外文件。
- 已存在的 `docs/superpowers` 与 OpenSpec 产物不会自动删除；项目级冲突技能只移入备份，不删除。
- CodeGraph 平台 bundle 体积较大（当前 win32-x64 解包约 277 MB），由安装时的可选依赖提供；不支持或缺少对应平台包时 CodeGraph MCP 会记录警告且不启动，其余功能继续工作。
- 插件要求 DSH `0.3.0-rc.1` 兼容线（peer/dev 保持 `^0.3.0-rc.1` / 精确版本）与 Node 24.22.3+；`@deepseek-ai/*` 只进 peer/dev，唯一非宿主运行时直接依赖是固定版本的 `@colbymchenry/codegraph`。

## 开发与测试

```powershell
pnpm install
pnpm test                       # 离线；根脚本跑所有包测试与 tag 解析测试
pnpm check:upstream             # 离线核对 vendor 与 Superpowers/OpenSpec 技能快照
```

在 DSH 沙箱内 `pnpm test` 若因子进程限制报 `spawn EPERM`，在包目录运行 `node --test-isolation=none --test`。测试离线，不依赖全局 `openspec` 或全局 `codegraph`；`test/workflow/openspec-cli.test.js` 与 `test/codegraph/cli.test.js` 直接运行随包 CLI。实现保持纯 JS + JSDoc、ESM、TAB、双引号、分号、LF。发布前按仓库约定走 `node scripts/smoke-profile.mjs` 真实安装冒烟。
