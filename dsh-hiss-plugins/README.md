# dsh-hiss-plugins

一个 DeepSeek Harness **bundle 插件**（v5.3.0）。安装一个包得到四个可开关功能：**git-bash**、**workflow**（统一 Superpowers 方法、内置 OpenSpec 技能、OpenSpec 规格流程与随包固定 CLI）、**ponytail**（内置 6 个技能）、**extend**（`/init`、`/fix`、`/feat`、`/review`、`/simplify`）。另有一个载体行提供 `/workflow` 控制与迁移命令、管理标签、设置页（含用途子智能体配置、工具可用性与常用模板）、项目初始化模式、随包 CodeGraph MCP 与插件规则。版本变更见 [CHANGELOG.md](CHANGELOG.md)。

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

v5.3.0 在设置页新增可增删的用途子智能体列表：每个子智能体分别配置名称、模型、调用描述、提示词与工具可用性，保存在 `~/.dsh/hiss-plugins.json` 的 `subagents`。载体行把已配置子智能体的名称和调用描述注入系统提示词；模型通过原生 `subagent` 工具的 `name` 参数选择对应配置，插件在委托启动时自动应用其模型和提示词。内置 5 个常用模板：`code-reviewer`、`explorer`、`debugger`、`test-engineer`、`doc-writer`，可一键加入缺少的模板。工具可用性提供只读、只读 + 联网、可读可写、可读可写 + 联网、全部（默认）五个快捷预设，并在进程内子智能体首次调用模型前限制可见工具、用守卫拒绝绕过限制的调用；模板默认将审查/探索设为只读，调试/测试/文档设为可读可写。旧的单子智能体字段 `subagentName`、`subagentPrompt` 读取时忽略；无需修改宿主包。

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

- 工作流也按自然语言意图启动：请求明确匹配模型可调用的 workflow 技能描述时，模型直接用 `skill` 工具加载并执行，不要求用户输入斜杠命令；显式命令和直接指令优先，普通提问、解释、偶然提及或没有明确匹配时不强制套用流程。
- `/openspec [request]` 显式选择完整流程，统一提示中携带随包 CLI 的绝对命令；OpenSpec 技能提供各阶段的详细操作说明，`hiss-workflow` 仍是统一分级与所有权入口。
- OpenSpec 初始化使用同一入口和 `--tools none --no-animation --scope project`，不再生成项目级 `openspec-*` 副本；只有 workflow 行活跃时才可能运行：`always` 在后台自动初始化，`smart` 仅在完整规格流程或明确请求时由模型决定。它不属于旧的两框架开关。
- `extend` 仍注册 `/feat`、`/fix`，并把 `hiss-fix`、`hiss-feat`、`hiss-review`、`hiss-init`、`simplify` 注册为模型可调用的 workflow 技能；前四个仅模型调用（用户仍使用原斜杠命令），`simplify` 同时保留用户与模型调用。workflow 行活跃时，extend 在每次调用时通过可选运行期链接把 `/feat`、`/fix` 请求交给统一分级、阶段推进与按需询问规则：Direct/Focused 在对话中完成并直接实施，Full 变更由 OpenSpec 唯一编写规划产物并遵守其规划/应用边界；workflow 不在时，两命令使用独立的阶段化提示。自动技能始终使用独立阶段化提示；workflow 活跃时由常驻策略和技能首段提醒先分级，并让 OpenSpec 拥有 Full 产物。`/init`、`/review` 与 `/simplify` 不参与该联动。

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

- `/init`：按阶段定位目标、收集证据、选择内容并写入、验证 `AGENTS.md`；证据充分时直接完成，仅在目标或指令确有歧义时询问；不接受参数。模型识别到创建或更新 `AGENTS.md`、为未来编码代理记录仓库约定的自然语言意图时，会自动加载 `hiss-init` 技能，无需用户输入命令。
- `/fix [symptom]`：按“定位根因 → 探索方案 → 选择方案 → 实施验证”推进。清晰的 Direct/Focused 工作在证据充分且变更局部、可逆时自主选择并完成，不设例行确认；仅在范围或需求不清、需求冲突、取舍依赖用户偏好、缺少授权或风险较高时提出一个具体问题并等待。workflow 活跃时先分级：Direct/Focused 不写持久计划；Full 变更由 OpenSpec 唯一编写规划产物，并遵守其确认或新请求后再应用的边界。用户直接用自然语言要求诊断或修复故障时，模型会自动加载 `hiss-fix` 技能，按相同阶段执行，无需输入 `/fix`。
- `/feat [feature]`：按“理解需求与代码 → 探索设计 → 选择设计 → 测试先行实施 → 验证报告”推进；与 `/fix` 相同，清晰、局部、可逆的选择自主继续，必要时才提出一个具体问题，不设例行确认。需求不清或冲突时先探索可行设计，再在需要用户决定时询问。workflow 活跃时先分级：Direct/Focused 不写持久计划，Full 变更走 OpenSpec 并遵守其规划/应用边界；workflow 不活跃时使用独立阶段提示。用户直接用自然语言要求新增或修改功能时，模型会自动加载 `hiss-feat` 技能，无需输入 `/feat`。
- `/review [target]`：按“确定范围 → 阅读上下文 → 分析问题 → 核实 → 报告并停止”推进；只读，不修改文件，不创建规格或计划；报告后不强制询问是否应用修复，用户可再请求修复或运行 `/fix`。用户直接用自然语言要求审查代码、变更或 diff 时，模型会自动加载 `hiss-review` 技能，保持只读，无需输入 `/review`。
- `/simplify [target or focus]`：由 extend 的可选 `skills` 注入注册为模型与用户都可调用的 runtime 技能，用户仍走 DSH 原生 `/技能名` 调用，不注册同名宿主命令；用户直接要求精简、统一或清理范围内的文字、术语、代码或测试时，模型也会自动加载该技能。按“确定范围 → 整理候选清理 → 选择安全改动 → 应用并验证 → 报告”推进；精炼中英文文字、统一术语并简化代码和测试，保留含义、行为、公共契约和有意义的覆盖。不带参数或未指定目标时处理当前任务及其直接相关文件，不作无提示的全仓清理；范围或术语不明确、或改动会影响受支持行为时先提出一个具体问题，否则不设例行确认。规则改编自 [Legend Skills 的 simplify](https://github.com/legendapp/legend-skills)，MIT 许可与固定版本见包内 `lib/extend/simplify-NOTICE.md`。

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

同一页面的“子智能体”（Subagents）一节先设置“合并汇报比例”（Combined report ratio）：1–100 的整数百分比，默认 80，保存到 `~/.dsh/hiss-plugins.json` 的 `subagentReportRatio`；缺省或损坏值按 80 处理，输入无效时保留草稿并提示而不写入。其下维护用途子智能体列表，可添加、删除并用一个保存按钮提交整组配置：

- **名称**（Name）：模型的调用标识，同时作为子智能体实例名。须以小写字母开头，仅含小写字母、数字和连字符，最多 32 字符，不能是 `lead`，列表内唯一。同父已有同名子智能体时自动追加 `-2`、`-3`…。
- **模型**（Model）：每项可选一个模型，或保留“宿主默认（不覆盖）”以沿用原生默认子智能体模型/父 Agent。已保存但当前目录不提供的模型仍保留显示并标注不可用。
- **工具可用性**（Tool access）：按快捷预设限制该子智能体可用的工具：
  - 只读：读文件、检索、只读分析与代码探索工具；不允许写文件、命令执行、联网、MCP 工具或继续派生子智能体。
  - 只读 + 联网：只读工具加上 `web_search`、`web_fetch`。
  - 可读可写：只读工具加上写文件/编辑工具与 shell/终端/后台任务执行；不含联网、MCP 工具或继续派生。
  - 可读可写 + 联网：可读可写工具再加上联网工具。
  - 全部（默认）：不限制，行为与原生子智能体一致。

  限制同时通过每个子智能体的工具集掩码和运行时守卫执行，未识别的 MCP/自定义工具在受限预设中默认拒绝；需要这些工具时请选择“全部”。
- **调用描述**（Description）：一句话告诉模型该子智能体适合处理什么；名称和描述会出现在系统提示词中，提示词和模型设置不会暴露给父模型。
- **提示词**（Prompt）：非空时前置到发给该子智能体的初始任务提示词之前；可留空。

“添加常用子智能体”提供 5 个内置模板：代码审查（`code-reviewer`）、代码库探索（`explorer`）、调试（`debugger`）、测试（`test-engineer`）、文档（`doc-writer`）。模板的名称与调用描述保持简短、互不重叠，详细检查项和输出要求放在各自提示词中；加入后可继续编辑或删除。

模型调用原生 `subagent` 工具并传入已配置的 `name` 时，插件应用该配置的模型与提示词；未配置的名称或省略名称仍走原生通用子智能体行为。配置在每次委托启动和每次系统提示词组装时读取当前保存值，保存后下一次调用即生效，无需重启；插件卸载时恢复宿主原始委托入口。该功能由载体行实现，不依赖对宿主包的修改。

### 子智能体合并汇报

载体行活跃时，按直接父智能体收集父交付（parent-delivered）的子智能体激活。每个收集组在启动时快照当前的 `subagentReportRatio`：设组内已启动 `N` 个、已返回且未汇报 `K` 个，当 `K × 100 ≥ 比例 × N` 时，将已返回的 `K` 个结果按启动顺序合成一条通知发送；仍未返回的子智能体随后各自完成时直接汇报。触发后会移出该收集组，新启动的子智能体按当时比例建立新组。单一子智能体同样满足 `1/1 = 100%`，走同一公式和同一通知格式，没有单/多分支。

合并或直接通知包含每个子智能体的运行名称、结束状态、诊断、最终文本（或“没有收尾文本”）、结构化结果，或结果 Promise 拒绝时的错误；单个失败不会阻止同组其他结果汇报。通知只发给仍在线的原父智能体：父智能体空闲时用 follow-up 唤醒，运行中用 steer；父智能体已销毁或被同 id 的新实例替换时不投递。子智能体直接发给父智能体的消息不经过批处理，保持即时送达。调用方自行交付（caller delivery）的激活原样透传；启动失败不入组。

卸载载体行后，新委托恢复宿主原生的逐个通知；已拦截的组仍按原比例完成唯一一次汇报。该比例只影响父交付的自动完成通知，不设超时，也不新增模型工具或持久化队列。

`initMode` 只有三种值：

- `always`（总是）：新会话打开缺少产物的可写项目时，载体行在后台用随包 CLI 初始化 `.codegraph`，并在 workflow 行活跃时初始化 `openspec`。沿用会话沙箱、只读跳过、跨进程项目锁、后台不阻塞与失败只记日志；此模式不要求模型自行决定初始化。
- `smart`（智能）：插件不启动后台初始化。系统提示把该设置作为用户的一次性授权，让模型按当前任务分别决定两个工具，无需再次询问。CodeGraph 只在缺少 `.codegraph` 且任务确实需要代码结构探索时考虑，简单局部修改跳过；OpenSpec 只在 workflow 行活跃、缺少 `openspec`，且任务进入完整规格流程或明确请求 OpenSpec 时初始化，Direct/Focused 不初始化。模型在项目根目录通过普通 shell 直接运行随包命令，沿用会话沙箱；只读会话跳过，不绕过沙箱、不安装全局 CLI。初始化失败时继续任务并报告，同一任务内不反复重试。
- `off`（关闭）：不后台初始化，也不指导模型主动初始化；用户明确要求时仍可运行随包初始化。缺省、损坏或无法识别的设置都读取为 `off`。

旧配置只在读取时迁移，不改写原文件：`autoInitOpenspec` 与 `autoInitCodegraph` 都为 `true` 时读取为 `always`，其他旧组合（包括只开一项）读取为 `off`；文件里同时有合法 `initMode` 时以新值为准。下次通过设置页或设置路由保存时只写入 `initMode`。旧版本不识别该字段，回退后会按两个旧开关均关闭处理，需要重新开启旧开关。

`smart` 中模型触发的初始化是普通 shell 命令，不受 `always` 后台运行器跨进程锁保护；这是有意的简化，后台自动初始化的锁与保障不变。

## 已知边界

- DSH 的技能优先级是项目级高于插件 runtime、runtime 高于用户级。插件内置的 Superpowers、OpenSpec、Ponytail runtime 技能覆盖同名用户级副本；项目目录里另放的同名技能仍不能被 runtime 覆盖（OpenSpec 旧项目副本由 `project-skills.js` 备份移走）。新增自动工作流技能使用 `hiss-fix`、`hiss-feat`、`hiss-review`、`hiss-init` 前缀名，避免覆盖用户级常见同名技能；项目级同名技能仍可覆盖它们。`/simplify` 沿用既有 runtime 名称，因此仍会覆盖同名用户级副本。
- `/simplify` 与新增的自动 workflow 技能遵循同一优先级：项目级同名技能可以覆盖插件 runtime 版本，同名宿主命令也优先；模型可能误判意图而未选用或选错流程，自动选择是技能描述与策略引导，不是强制拦截。`/simplify` 的清理规则也是模型指令，不是强制检查或确定性改写器。
- 这些是模型指令与技能注册层面的编排，不是文件系统强制拦截；模型仍可能误判复杂度、意图或写出额外文件。
- 已存在的 `docs/superpowers` 与 OpenSpec 产物不会自动删除；项目级冲突技能只移入备份，不删除。
- 用途子智能体的模型覆盖依赖后端声明 `agentOptions` 能力（随包 spawn/fork 支持）；不支持的后端只应用名称和提示词。修改已配置子智能体列表会改变注入的系统提示词段。
- 工具可用性限制应用于进程内 spawn/fork 子智能体；外部或 ACP 后端自行管理工具权限。受限预设中的 shell 命令仍可能访问网络，联网预设控制的是 `web_search`/`web_fetch` 工具可见性。
- 合并汇报按每个直接父智能体独立计算，依赖载体行活跃时的 `startActivation` 包装与 DSH 提供的激活结果 Promise；不合并子智能体直接发给父智能体的消息，不拦截调用方自行等待的结果，不改变子智能体运行时长或容量。比例修改只影响之后新建的收集组。
- CodeGraph 平台 bundle 体积较大（当前 win32-x64 解包约 277 MB），由安装时的可选依赖提供；不支持或缺少对应平台包时 CodeGraph MCP 会记录警告且不启动，其余功能继续工作。
- 插件要求 DSH `0.3.0-rc.1` 兼容线（peer/dev 保持 `^0.3.0-rc.1` / 精确版本）与 Node 24.22.3+；`@deepseek-ai/*` 只进 peer/dev，唯一非宿主运行时直接依赖是固定版本的 `@colbymchenry/codegraph`。

## 开发与测试

```powershell
pnpm install
pnpm test                       # 离线；根脚本跑所有包测试与 tag 解析测试
pnpm check:upstream             # 离线核对 vendor 与 Superpowers/OpenSpec 技能快照
```

在 DSH 沙箱内 `pnpm test` 若因子进程限制报 `spawn EPERM`，在包目录运行 `node --test-isolation=none --test`。测试离线，不依赖全局 `openspec` 或全局 `codegraph`；`test/workflow/openspec-cli.test.js` 与 `test/codegraph/cli.test.js` 直接运行随包 CLI。实现保持纯 JS + JSDoc、ESM、TAB、双引号、分号、LF。发布前按仓库约定走 `node scripts/smoke-profile.mjs` 真实安装冒烟。
