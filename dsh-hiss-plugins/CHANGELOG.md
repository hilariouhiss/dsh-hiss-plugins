# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-plugins@5.3.0...HEAD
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
