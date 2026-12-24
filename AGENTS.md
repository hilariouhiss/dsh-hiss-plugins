# AGENTS.md

落地修改前按需阅读；项目行为、命令和流程都以其文档/实现为准，本文件只保留无法从别处获取的约定。

## 先读这些

- [README.md](README.md)：安装、开发命令、功能概览。
- [包 README](dsh-hiss-work/README.md)：单行常开插件、命令、内置技能、第一方 `hiss-cli`、随包 CodeGraph、附加功能（提交规范、Keep a Changelog、AGENTS.md 自动维护）、上游同步与已知边界。
- [package.json](dsh-hiss-work/package.json) 与 [publish.yml](.github/workflows/publish.yml)：版本、依赖、脚本、发布流程。
- [policy.js](dsh-hiss-work/lib/workflow/policy.js) 与 [OpenSpec 配置](.hiss/config.yaml)：工作流、规格规则；进行中的变更见 [.hiss/changes/](.hiss/changes/)，主规格见 [.hiss/specs/](.hiss/specs/)。
- [test/](dsh-hiss-work/test/)：离线契约与回归测试；[sync-upstream.mjs](scripts/sync-upstream.mjs)：上游同步入口。
- 运行期设置与状态在用户目录（`~/.dsh/hiss-work.json`、`~/.dsh/hiss-work-rules.json`、`~/.dsh/hiss-work/agents-md.json`），不在仓库内。

## 仓库结构

- pnpm 单仓，唯一发布包 `dsh-hiss-work/`；ESM、纯 JS + JSDoc、无构建步骤、TAB 缩进、双引号、分号、显式 `.js` 导入、LF。Node `^24.22.3 || >=26.13.1`，DSH `^0.3.0-rc.1 || ^0.4.0-alpha.1`（`engines.dsh` 单独决定兼容性）。
- 入口 `lib/index.js` 是唯一常开插件行，挂载 `lib/{setup,subagents,codegraph,workflow,ponytail,extend,gitbash,conventions,agents-md}`。`lib/*/index.js` 只做宿主接缝（`ctx.inject`，缺可选服务只降级对应功能）；纯逻辑放同目录独立模块，不导入宿主以便 `node --test` 直接测。`lib/client.js` 是手写 lazy-CJS 浏览器半（设置页、命令回显、提示隐藏），改动需要刷新页面并跑 `test/client.test.js`。
- CLI：`bin/hiss-cli.js` + `lib/hiss-cli/` 是规格流程 CLI（项目目录 `.hiss/`，变更元数据 `.hiss.yaml`，不兼容旧 `openspec/`）；`bin/hiss-check.js` + `lib/conventions/{commit,changelog,check-cli}.js` 校验提交信息与 `CHANGELOG.md`；`lib/conventions/hooks.js` 安装/移除受管 `commit-msg` 钩子；`lib/agents-md/` 负责仓库指纹、按项目状态与自动维护排队。均只使用 Node 内置模块，不联网、不查 `PATH`。
- 技能：`lib/skills/<name>/` 是派生第一方技能；`upstream/<source>/<name>/` 是上游原样基线，运行时永不注册、不手改。`lib/workflow/{policy,skills,hiss-skills}.js` 组装提示段与技能包。
- 仓库脚本在 `scripts/`（`sync-upstream.mjs`、`smoke-profile.mjs`、`resolve-tag*.mjs`）；CI 仅 `.github/workflows/publish.yml`，runner 为 `windows-latest`，测试按 Windows 语义断言（路径大小写、`C:/...`、Git Bash 解析）。

## 命令

- 安装：`pnpm install`。
- 全量：在仓库根跑 `pnpm test`（`pnpm -r test` 即包内 `node --test`，再加 `node --test scripts/resolve-tag.test.mjs`）。
- 窄测试：`cd dsh-hiss-work && node --test test/path/to/file.test.js`；若子进程受沙箱限制报 `spawn EPERM`，或要一次跑完包内全部测试，用 `node --test-isolation=none --test [files]`。
- 上游校验：`pnpm check:upstream`（离线核对基线与派生哈希）。`pnpm run sync:upstream -- <source> <ref>` 只在开发期联网刷新基线并打印需移植的差异，移植后用 `node scripts/sync-upstream.mjs --accept <registered-name...>` 确认，`--notices` 重生成 `THIRD_PARTY_NOTICES.md`。不手改锁摘要或许可/出处记录。
- 冒烟：`pnpm smoke`（`node scripts/smoke-profile.mjs`）：打包、临时 profile 安装、启动 PATH 上的真实 `dsh`；需要网络与 `pnpm`，在普通 shell（非受限沙箱）运行。发布前必须跑。
- 校验器：`cd dsh-hiss-work && node bin/hiss-check.js commit-msg <file>`、`node bin/hiss-check.js changelog [path]`（退出码 0 通过、1 校验失败、2 用法错误；`--json` 输出结构化结果）。规格 CLI 在仓库根用 `node dsh-hiss-work/bin/hiss-cli.js <cmd>`（读取 `.hiss/`）。

## 本文件维护的约定

- 唯一第三方运行时依赖是固定版本 `@colbymchenry/codegraph@1.6.7`；`@deepseek-ai/*` 只进 peer/dev（dev 固定 `0.4.0-alpha.1`）。不引入第三方包树；运行时绝不联网、不安装或升级全局 CLI；单测不写真实 home，涉及设置/状态/仓库的测试传临时 `settingsPath`/`statePath` 与临时 git 仓库。
- 附加功能开关（`lib/setup/settings.js`，默认开启）：`conventionalCommits`、`keepAChangelog`、`autoAgentsMd`。规则段文本逐次读取设置；`lib/conventions/index.js` 在 `onSettingsChange`/`agent/created` 时同步技能注册（用 `skills.register` 返回的 disposer）与钩子；`lib/agents-md/index.js` 用单条 promise 链串行检查并按项目合并并发排队。改这些行为要同步 `test/setup/*`、`test/client.test.js`、`test/conventions/*`、`test/agents-md/*`。
- 仓库有受管 `.git/hooks/commit-msg`（由插件按 `conventionalCommits` 安装，带 `# dsh-hiss-work managed commit-msg hook` 标记）：提交信息必须符合 Conventional Commits，否则提交被拒。不要删除或改写受管钩子；插件也永不覆盖非受管钩子。仓库自身的 `.hiss/.gitignore` 内容为 `*` 自忽略：已跟踪文件保持跟踪，新增 `.hiss/` 文件必须 `git add -f`；`hiss-cli init` 新建根时只写一次 `.hiss/.gitignore`，不覆盖已有文件、不改项目根 `.gitignore`。
- OpenSpec 工作流：Direct/Focused 不写持久计划；Full change 由 `.hiss/` 的 `hiss-cli` 流程独占 proposal/specs/design/tasks/archive（见包 README 与 `hiss-workflow` 技能）。
- 发布：大变动只升次版本号，修复升补丁号；提交用英文 Conventional Commits；同步 `package.json`、README、CHANGELOG（Keep a Changelog 1.1.0，改后跑 `hiss-check changelog` 确保通过）与测试；tag 必须为 `dsh-hiss-work@<版本>`（`node scripts/resolve-tag.mjs` 校验）；发布前跑全量测试、`pnpm check:upstream` 与真实 `pnpm smoke`，由 CI trusted publishing 发布。
