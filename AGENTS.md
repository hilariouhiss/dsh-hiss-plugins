# AGENTS.md

落地修改前按需阅读；项目行为、命令和流程都以其文档/实现为准，本文件只保留无法从别处获取的约定。

## 先读这些

- [README.md](README.md)：安装、开发命令、功能概览。
- [包 README](dsh-hiss-plugins/README.md)：五条顶层行、四个开关、命令、内置技能、随包 CodeGraph、上游同步与已知边界。
- [package.json](dsh-hiss-plugins/package.json) 与 [publish.yml](.github/workflows/publish.yml)：版本、依赖、脚本、发布流程。
- [policy.js](dsh-hiss-plugins/lib/workflow/policy.js) 与 [OpenSpec 配置](openspec/config.yaml)：工作流、规格规则；进行中的变更见 [openspec/changes/](openspec/changes/)。
- [test/](dsh-hiss-plugins/test/)：可执行的契约与回归测试；[sync-upstream.mjs](scripts/sync-upstream.mjs)：上游同步入口。

## 本文件维护的约定

- 运行时保持 ESM、纯 JS + JSDoc、TAB 缩进、双引号、分号、显式 `.js` 导入、LF。
- 纯逻辑模块不导入宿主；`lib/*/index.js` 只做接缝。单测未完全模拟真实宿主服务，发布前做真实 DSH 验证（`pnpm smoke`）。
- 上游同步只在开发期执行；运行时绝不联网，不手改 `vendor/`、锁摘要或许可/出处记录。
- 发布：大变动只升次版本号，修复升补丁号；提交用英文 Conventional Commits；同步 `package.json`、README、测试；tag 必须为 `dsh-hiss-plugins@<版本>`；发布前跑全量测试、`pnpm check:upstream` 与真实 `pnpm smoke`，由 CI trusted publishing 发布。
