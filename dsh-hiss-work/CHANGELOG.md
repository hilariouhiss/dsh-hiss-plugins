# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-25

### Added

- 首个正式发布 `dsh-hiss-work`：单个常开插件行承载统一工作流（Superpowers 方法 + OpenSpec 规格流程）、Ponytail、`/init`、`/fix`、`/feat`、`/review`、`/hiss`、`/ponytail`、`/workflow` 与 `/simplify` 精简技能、Windows Git Bash、随包 CodeGraph MCP、用途子智能体及合并汇报、全局/项目规则与设置页。
- 包内第一方 `hiss-cli` 与 `hiss-check` 校验器，以及 29 个派生技能（10 个 Superpowers、6 个 Ponytail、13 个 OpenSpec 派生技能）；保留上游原样基线、出处与锁校验，运行时只使用第一方派生技能。
- 项目初始化模式 `initMode`（`always` / `smart` / `off`）、`AGENTS.md` 自动维护，以及 Conventional Commits 与 Keep a Changelog 附加功能（含受管 `commit-msg` 钩子和关闭开关后的即时同步）。

### Changed

- 新包使用 `dsh-hiss-work` 名称与从 `1.0.0` 开始的版本线；旧的 `dsh-hiss-plugins` 配置在新文件不存在时只读回退，首次保存写入新文件且旧文件永不改写。
- 精简内部共用逻辑、重复分支、提示重复语与死代码，统一原子 JSON 写入与系统提示段注册；测试改用确定性等待并使用规范化临时路径，既有行为与覆盖保持不变。

### Fixed

- 修正 `hiss` 与 `hiss-explore` 技能中将 `config.yml` 当作可用配置文件的说明，统一只读取 `.hiss/config.yaml`。
- 修正工作流技能与 `/hiss` 提示中无效的 `hiss-cli instructions --json` 示例，改为带目标以及（除 `create` 外）变更名的完整命令。

[Unreleased]: https://github.com/hilariouhiss/dsh-hiss-plugins/compare/dsh-hiss-work@1.0.0...HEAD
[1.0.0]: https://github.com/hilariouhiss/dsh-hiss-plugins/releases/tag/dsh-hiss-work@1.0.0
