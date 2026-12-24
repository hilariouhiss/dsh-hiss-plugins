# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [6.1.2] - 2026-12-25

### Fixed

- 修正 `commit-msg` 钩子测试对 Windows 8.3 短路径与长路径别名的比较：临时目录统一取规范化路径，确保 CI 在 Windows runner 上通过。

## [6.1.1] - 2026-12-25

### Changed

- 精简内部共用逻辑、重复分支、提示重复语与死代码，统一原子写入与系统提示段注册；测试改用确定性等待，消除偶发时序失败，既有行为与覆盖保持不变。

### Fixed

- 修正 `hiss` 与 `hiss-explore` 技能中将 `config.yml` 当作可用配置文件的说明，统一只读取 `.hiss/config.yaml`。
- 修正工作流技能与 `/hiss` 提示中无效的 `hiss-cli instructions --json` 示例，改为带目标以及（除 `create` 外）变更名的完整命令。

## [6.1.0] - 2026-12-24

### Added

- 附加功能“AGENTS.md 自动维护”：Settings 页 Extras 组新增第三个默认开启开关 `autoAgentsMd`（保存到 `~/.dsh/hiss-work.json`，缺失或损坏读为开启，只接受布尔值）；关闭后不检查、不排队、不写状态，已有 `AGENTS.md` 保持不动；重新开启即时检查在线会话。
- 自动维护检查在插件激活（已有会话）、每次 `agent/created` 与开关打开时运行：对每个可写会话的项目根（最近的含 `.git` 祖先，否则 cwd）计算仓库指纹（版本 + 根下三层内清单/配置文件的路径与内容 + 顶层条目名，排除 `.git`、`node_modules`、`.hiss` 等目录与 `AGENTS.md`、时间戳），与 `~/.dsh/hiss-work/agents-md.json` 中按项目根记录的状态比较；`done` 且指纹相同不排队，否则把隐藏的持久 follow-up（source kind `agents-md`）排入会话，要求模型按现有 `/init` 流程与 `hiss-init` 技能就地创建/更新 `AGENTS.md`（只改该文件、不提交、不设例行确认）。
- 维护状态机：`pending` 记录指纹与 `AGENTS.md` 哈希；文件变化→`done`；文件存在未变→最多重试一次后 `done`；文件仍缺失→后续会话继续排队；指纹变化→按新指纹重新排队；只读会话跳过，失败只记 `dsh-hiss-work:` 警告；浏览器半隐藏 `agents-md` 提示消息且不显示命令芯片。

## [6.0.0] - 2026-12-24

### Added

- 附加功能“提交规范与变更历史”，Settings 页 `dsh-hiss-work` 新增“附加功能 / Extras”组：`conventionalCommits` 与 `keepAChangelog` 两个默认开启的布尔开关（保存在 `~/.dsh/hiss-work.json`，缺失或损坏读取为开启，非法写入返回 `invalid-value`），保存后即时生效无需重启。
- 开启时注入常驻提示段 `hiss-work:conventional-commits`（Conventional Commits 1.0.0）与 `hiss-work:keep-a-changelog`（Keep a Changelog 1.1.0），并注册仅模型可调用的 `conventional-commits`、`keep-a-changelog` 技能；关闭时提示段为空、技能从目录移除。
- 新增校验器 `hiss-check`（`bin/hiss-check.js` + `lib/conventions/`，Node 内置模块、不联网）：`hiss-check commit-msg <file>` 校验提交信息头/类型/空行/`BREAKING CHANGE` 脚注（自动生成头部放行，开关关闭时直接通过），`hiss-check changelog [path]` 校验 Keep a Changelog 结构，`hiss-check version` 输出版本；失败退出 1、用法错误 2，支持 `--json` 与 `--settings`。
- `conventionalCommits` 开启时为在线会话的 git 仓库安装带标记的受管 `commit-msg` 钩子（激活、新会话、开关打开时同步，遵循 `git rev-parse --git-path hooks`、worktree 与 `core.hooksPath`），不合规提交被 git 拒绝；关闭开关时移除受管钩子，残留钩子因设置关闭而放行；不覆盖已有非受管钩子，非 git 目录跳过。

### Changed

- 第一方 CLI 全面改名为 `hiss-cli`：入口 `bin/hiss-cli.js`、实现 `lib/hiss-cli/`、`lib/workflow/hiss-cli.js` 与 `lib/workflow/hiss-skills.js`，导出名 `bundledHissCli` / `hissCliCommand` / `bundledHissSkills` / `HISS_SKILL_NAMES`，错误类 `HissCliError` 与错误码 `no_hiss_root`；用法与报错文本同步改名。
- **BREAKING** CLI 项目目录改为 `.hiss/`（`.hiss/config.yaml`、`.hiss/specs/`、`.hiss/changes/<name>/` 与 `.hiss/changes/archive/`），变更元数据 `.hiss.yaml`；不再读取或写入旧 `openspec/` 目录与 `.openspec.yaml`。`hiss-cli init` 首次初始化时写入内容为 `*` 的 `.hiss/.gitignore` 使目录自忽略，不改项目根 `.gitignore`，已初始化的根不写任何文件。
- **BREAKING** 斜杠命令 `/openspec` 改为 `/hiss`，提示消息 source kind 改为 `hiss`；13 个 OpenSpec 派生技能改为 `hiss`、`hiss-explore`、`hiss-propose`、`hiss-new-change`、`hiss-continue-change`、`hiss-ff-change`、`hiss-update-change`、`hiss-apply-change`、`hiss-verify-change`、`hiss-sync-specs`、`hiss-archive-change`、`hiss-bulk-archive-change`、`hiss-onboard`，技能正文的命令、路径与交叉引用同步改名，上游基线保持原名；`upstream.lock.json` 的 OpenSpec 来源键改为注册名，`sync-upstream` 增加 `hiss` ↔ `openspec`、`hiss-<x>` ↔ `openspec-<x>` 映射。
- 兼容 DSH `0.4.0-alpha.1`：`engines.dsh` 与宿主 peer 范围扩为 `^0.3.0-rc.1 || ^0.4.0-alpha.1`，开发与测试依赖升到 `0.4.0-alpha.1`。
- **BREAKING** 包与目录改名为 `dsh-hiss-work`；`cordis.patch.yml` 只插入一行 `dsh-hiss-work`，旧的五行与四个功能开关不再存在（不兼容）。
- **BREAKING** 全部功能常开：git-bash、统一工作流、ponytail、扩展命令、随包 CodeGraph、用途子智能体与合并汇报、插件规则、设置路由与项目初始化都由同一入口挂载；缺可选宿主服务时只降级对应功能。
- **BREAKING** 插件自有标识与路径全部改名：设置文档 `~/.dsh/hiss-work.json`、规则库 `~/.dsh/hiss-work-rules.json`、路由 `/hiss-work/settings`、初始化锁目录 `~/.dsh/hiss-work-init/`、项目备份目录 `.dsh-hiss-work/migration-backup/`、提示段 `hiss-work:*`、effect 标签 `hiss-work.*`、日志前缀 `dsh-hiss-work:`、locale 命名空间 `hissWork`。新文件不存在时只读回退到旧的 `hiss-plugins.json` / `hiss-rules.json`，旧文件永不改写；已有的 `.dsh-hiss-plugins/` 目录不再读写。
- **BREAKING** `/workflow` 只保留 `status` 与 `migrate [--apply]`；`on` / `off` 返回用法错误。
- **BREAKING** `/fix` 与 `/feat` 始终使用统一分级提示，不再有独立回退提示。
- **BREAKING** 删除 Plugins 页的四开关标签页；Settings 页（初始化模式、子智能体、全局与项目规则）保留，标题为 `dsh-hiss-work`。
- OpenSpec CLI 改为包内第一方实现（`bin/hiss-cli.js` + `lib/hiss-cli/`）：只用 Node 内置模块、不联网、不查 `PATH`，使用 `.hiss/` 目录与 `.hiss.yaml` 变更元数据；实现 `init`、`context`、`list`、`show`、`status`、`instructions`、`new change`、`validate`、`archive`、`sync specs`、`version`，不实现 store、workset、lifecycle、preset、feedback、dashboard、config profile、install、update。
- 运行时技能改为第一方派生版本 `lib/skills/<name>/`，上游原样基线保留在 `upstream/<source>/<name>/`（不注册、不手改）；`upstream.lock.json` 记录每个技能的基线与派生哈希，`sync-upstream` 刷新基线并报告需要移植的技能，移植后用 `--accept` 确认。
- Git Bash 的 shell realm 改为运行时用 `ctx.isolate` 创建，patch 不再携带 `isolate` 与平台 `disabled`。

### Removed

- 第三方 `@fission-ai/openspec` 随包目录 `vendor/openspec/`（不兼容：包内不再携带第三方 CLI 依赖树）。
- 特性子路径导出 `./gitbash`、`./ponytail`、`./extend`、`./workflow` 及其图标导出。
- `lib/workflow/link.js` 与 workflow 行开关检测。

## [5.3.0] - 2026-12-24

### Added

- 在设置页新增用途子智能体列表：可添加、删除并分别配置名称、模型、调用描述、提示词与工具可用性，配置保存在 `~/.dsh/hiss-plugins.json` 的 `subagents`。
- 载体行把已配置子智能体的名称和调用描述注入系统提示词；模型通过原生 `subagent` 工具的 `name` 参数选择对应配置，插件自动应用其模型和提示词，并在重名时追加数字后缀。
- 内置 5 个常用子智能体模板：`code-reviewer`、`explorer`、`debugger`、`test-engineer`、`doc-writer`；支持一键添加缺少的模板，已有同名配置不覆盖，模板跟随中英文界面。
- 工具可用性快捷预设：只读、只读 + 联网、可读可写、可读可写 + 联网、全部（默认）。限制在进程内子智能体首次调用模型前生效，并用运行时守卫拒绝绕过限制的调用；受限预设默认排除 MCP、继续派生与未知工具。
- 模板默认将审查与探索设为只读，将调试、测试与文档设为可读可写。
- 新增基于自然语言意图的 workflow 自动选择：`hiss-fix`、`hiss-feat`、`hiss-review`、`hiss-init` 注册为模型可调用技能，`simplify` 同时支持用户与模型调用；显式斜杠命令继续可用，常驻策略只在意图明确匹配时自动加载，不强制套用流程。
- 新增用途子智能体合并汇报比例 `subagentReportRatio`（1–100，默认 80），对父交付的子智能体按比例合并完成通知，其余子智能体在完成后直接汇报。

### Changed

- 设置页新增工具可用性与子智能体模板编辑流程，支持客户端校验、保存失败保留草稿和错误提示。
- 子智能体模型可按配置覆盖宿主默认模型；未配置模型时保持原生默认/父 Agent 行为。
- `/fix` 与 `/feat` 改为端到端阶段流程：清晰、局部、可逆的 Direct/Focused 工作自主选择并完成，不设例行确认；需求不清或冲突、取舍依赖用户、缺少授权或风险较高时才询问，Full 变更仍由 OpenSpec 拥有规划产物并遵守其应用边界。
- `/review`、`/init` 与 `/simplify` 统一为分阶段指导并按需询问，保留只读、仅写 `AGENTS.md` 与行为/覆盖保护边界；`/simplify` 同步支持自然语言清理请求并更新署名说明。

### Removed

- 旧版单独的子智能体默认名称/提示词字段（`subagentName`、`subagentPrompt`）不再使用，读取时忽略。

## [5.2.1] - 2026-12-19

### Added

- 将 OpenSpec 与 CodeGraph 的初始化开关合并为一个 `initMode` 设置：`always`、`smart` 或 `off`。
- 设置页提供“初始化：总是 / 智能 / 关闭”选择；`smart` 由模型按任务决定是否运行随包初始化，`off` 仅允许用户显式触发。
- 旧配置读取时迁移：两个旧开关都为 `true` 时读取为 `always`，其他组合读取为 `off`。

### Changed

- 初始化指引随 `initMode` 与 workflow 行状态动态变化。

## [5.2.0] - 2026-12-17

### Added

- 内置 Ponytail 6 个 runtime 技能与完整 OpenSpec 13 个 runtime 技能。
- 固定依赖 `@colbymchenry/codegraph@1.6.7`，载体行注册随包 CodeGraph MCP 与初始化支持，不再依赖外部 CodeGraph。

### Changed

- runtime 技能解析优先于用户级同名技能；项目级技能仍可覆盖。

## [5.1.0] - 2026-12-16

### Added

- 统一 Superpowers 与 OpenSpec 为新的 `workflow` 行，移除旧的 `superpowers`、`openspec` 导出与相应覆盖。
- 新增 `/simplify` 命令（仅用户可调用的 runtime 技能）。
- `/workflow` 新增状态查看、开关切换与迁移命令，并在启用时备份冲突的项目级技能。
- 统一工作流提示、OpenSpec 随包 CLI 与按任务复杂度的直接/聚焦/完整流程选择。

### Removed

- 旧的 `dsh-hiss-plugins-superpowers` 与 `dsh-hiss-plugins-openspec` 两行合并为 `dsh-hiss-plugins-workflow`（不兼容变更）。

### Fixed

- 跟踪随包 OpenSpec 内嵌依赖文件，修复发布包与上游锁定校验覆盖不完整的问题。

## [5.0.1] - 2026-12-14

### Fixed

- 隐藏命令提示触发的冗余用户消息行，避免聊天记录出现第二个“收到执行请求”提示。

## [5.0.0] - 2026-12-14

### Added

- 插件命令执行时以用户气泡回显已输入的 `/init`、`/fix` 等命令。
- 设置页提供全局与项目规则编辑以及初始化设置。

### Changed

- 适配 DSH `0.3.0-rc.1` 兼容线，规则通过插件系统提示词注入。
- 插件规则与设置改为由载体行统一管理。

### Removed

- 移除 project-mcp 功能（不兼容变更），并修复相关评审问题。

## [4.2.0] - 2026-12-14

### Changed

- 将全局/项目规则编辑器移入插件设置页，统一设置体验。

## [4.1.0] - 2026-12-14

### Added

- 新增扩展命令行，提供 `/init`、`/fix`、`/feat` 及对应管理标签与提示流程。
- 新增 OpenSpec 集成和插件自有的全局/项目规则，注入系统提示词。
- 支持 DSH `0.3.0-alpha.1`。

### Removed

- 旧的 init、fix 独立行合并为扩展命令行（不兼容变更）。

## [3.0.1] - 2026-11-30

### Changed

- 发布元数据与文档同步更新。

## [3.0.0] - 2026-11-30

### Removed

- 移除 colgrep 与 codegraph 插件（不兼容变更）。

### Fixed

- 支持 DSH `0.2.3-alpha.3`。

## [2.0.0] - 2026-11-25

### Removed

- 移除手机配对（lan-access）插件（不兼容变更）。

## [1.5.1] - 2026-11-25

### Fixed

- 修复 lan-access 手机配对时的签名入口 URL 收集与可信来源校验。

## [1.5.0] - 2026-11-25

### Added

- project-mcp 的 `/mcp` 对话界面：按工作区持久化服务器开关、校验并原子写入 `.mcp.json` 条目。
- 支持在工作区与全局之间提升服务器、全局开关、两列折叠列表与刷新按钮。

### Fixed

- 加固 `/mcp` 对话框，避免数据丢失与过期开关状态。
- 修复对话框通过注入上下文读取工具的问题。

## [1.4.0] - 2026-11-16

### Added

- 新增 lan-access 插件，通过局域网向手机提供 Web GUI 与二维码页面。

### Fixed

- 精简二维码页面并调整弹窗尺寸。

## [1.3.1] - 2026-11-06

### Added

- colgrep 增加 agent 模式。

## [1.3.0] - 2026-11-06

### Added

- 新增 `/fix` 诊断优先命令。
- `/init` 指令改为折叠上下文展示。

## [1.2.2] - 2026-10-29

### Fixed

- 修复 `/mcp` 结果在没有回合的会话中不可见的问题。

## [1.2.1] - 2026-10-22

### Added

- 新增 `/mcp` 项目 MCP 服务器状态报告。

## [1.2.0] - 2026-10-20

### Added

- 新增 `/init` 生成或更新 `AGENTS.md` 的命令。

## [1.1.0] - 2026-10-16

### Added

- 新增 superpowers 与 ponytail 两个可开关功能行及其采纳提示。

## [1.0.0] - 2026-10-16

### Added

- 初始发布 `dsh-hiss-plugins`：将 colgrep、codegraph、project-mcp 与 git-bash 四个插件合并为一个 DSH bundle。
- 在 Plugins 页新增插件管理标签页。

[Unreleased]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-work@6.1.2...HEAD
[6.1.2]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-work@6.1.1...dsh-hiss-work@6.1.2
[6.1.1]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-work@6.1.0...dsh-hiss-work@6.1.1
[6.1.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-work@6.0.0...dsh-hiss-work@6.1.0
[6.0.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@5.3.0...dsh-hiss-work@6.0.0
[5.3.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@5.2.1...dsh-hiss-plugins@5.3.0
[5.2.1]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@5.2.0...dsh-hiss-plugins@5.2.1
[5.2.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@5.1.0...dsh-hiss-plugins@5.2.0
[5.1.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@5.0.1...dsh-hiss-plugins@5.1.0
[5.0.1]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@5.0.0...dsh-hiss-plugins@5.0.1
[5.0.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@4.2.0...dsh-hiss-plugins@5.0.0
[4.2.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@4.1.0...dsh-hiss-plugins@4.2.0
[4.1.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@3.0.1...dsh-hiss-plugins@4.1.0
[3.0.1]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@3.0.0...dsh-hiss-plugins@3.0.1
[3.0.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@2.0.0...dsh-hiss-plugins@3.0.0
[2.0.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.5.1...dsh-hiss-plugins@2.0.0
[1.5.1]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.5.0...dsh-hiss-plugins@1.5.1
[1.5.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.4.0...dsh-hiss-plugins@1.5.0
[1.4.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.3.1...dsh-hiss-plugins@1.4.0
[1.3.1]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.3.0...dsh-hiss-plugins@1.3.1
[1.3.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.2.2...dsh-hiss-plugins@1.3.0
[1.2.2]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.2.1...dsh-hiss-plugins@1.2.2
[1.2.1]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.2.0...dsh-hiss-plugins@1.2.1
[1.2.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.1.0...dsh-hiss-plugins@1.2.0
[1.1.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@1.0.0...dsh-hiss-plugins@1.1.0
[1.0.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/releases/tag/dsh-hiss-plugins@1.0.0
