# AGENTS.md

落地修改前按需阅读；项目行为、命令和流程都以其文档/实现为准，本文件只保留无法从别处获取的约定。

## 先读这些

- [README.md](README.md)：安装、开发命令、功能概览。
- [包 README](dsh-hiss-work/README.md)：单行常开插件、命令、内置技能、第一方 `hiss-cli`、随包 CodeGraph、上游同步与已知边界。
- [package.json](dsh-hiss-work/package.json) 与 [publish.yml](.github/workflows/publish.yml)：版本、依赖、脚本、发布流程。
- [policy.js](dsh-hiss-work/lib/workflow/policy.js) 与 [OpenSpec 配置](.hiss/config.yaml)：工作流、规格规则；进行中的变更见 [.hiss/changes/](.hiss/changes/)。
- [test/](dsh-hiss-work/test/)：可执行的契约与回归测试；[sync-upstream.mjs](scripts/sync-upstream.mjs)：上游同步入口。

## 本文件维护的约定

- 运行时保持 ESM、纯 JS + JSDoc、TAB 缩进、双引号、分号、显式 `.js` 导入、LF。
- 纯逻辑模块不导入宿主；`lib/*/index.js` 只做接缝。单测未完全模拟真实宿主服务，发布前做真实 DSH 验证（`pnpm smoke`）。
- 唯一第三方运行时依赖是固定版本的 `@colbymchenry/codegraph`；CLI 是包内第一方代码 `hiss-cli`（`bin/hiss-cli.js` + `lib/hiss-cli/`），项目目录 `.hiss/`、变更元数据 `.hiss.yaml`，不引入第三方包树，不兼容旧 `openspec/` 目录。
- `upstream/<source>/<name>/` 是上游原样基线，运行时永不注册、不手改；`lib/skills/<name>/` 是派生后的第一方技能，改动后用 `sync-upstream --accept` 更新锁摘要。
- 上游同步只在开发期执行；运行时绝不联网，不手改锁摘要或许可/出处记录。
- 发布：大变动只升次版本号，修复升补丁号；提交用英文 Conventional Commits；同步 `package.json`、README、测试；tag 必须为 `dsh-hiss-work@<版本>`；发布前跑全量测试、`pnpm check:upstream` 与真实 `pnpm smoke`，由 CI trusted publishing 发布。
