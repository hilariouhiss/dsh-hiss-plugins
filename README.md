# dsh-hiss-plugins

DeepSeek Harness (dsh) 插件仓库（pnpm workspace 单仓）：装一个包，得到五个可以单独开关的功能，外加 Plugins 页里的一个管理标签，以及 Settings 页里的两个自动初始化设置与插件自持的全局/项目规则编辑器。

## 插件

| 包 | 说明 |
|---|---|
| [dsh-hiss-plugins](dsh-hiss-plugins)（npm: `dsh-hiss-plugins`，v5.0.1） | 一个 bundle，六条顶层行：一条载体行 + 五条功能行；五个功能各有一个开关，Plugins 页里逐行启停；载体行另带两个自动初始化设置与插件自持的全局/项目规则（都在 Settings 页，system prompt） |

五个功能（行 id 就是开关的持久化地址）：

| 功能 | 行 id | 需要什么 | 说明 |
|---|---|---|---|
| git-bash | `dsh-hiss-plugins-gitbash` | Windows + Git for Windows | 把 Git Bash 接入为一级 shell（`bash` 工具，解析真正的 Git for Windows `bash.exe` 而非 PATH 上的 WSL 启动器；三档权限模式语义不变，受限模式下按标准升级路径使用）；非 Windows 默认禁用 |
| superpowers | `dsh-hiss-plugins-superpowers` | superpowers 技能集在被扫描的技能根里 | 常驻引导提示词段：任何回复前先检查有没有适用的 superpowers 技能，有就先加载（技能集本身由 DSH 原生发现，本包不安装技能） |
| ponytail | `dsh-hiss-plugins-ponytail` | `ponytail` 技能在被扫描的技能根里 | 采纳提示段（随等级变化）+ 宿主 `/ponytail` 等级命令（`lite`/`full`/`ultra`/`off`；默认 `full`，进程内按 agent 保存，不落盘） |
| extend | `dsh-hiss-plugins-extend` | 无（纯宿主命令） | 一个开关管四条宿主命令：`/init` 读项目并生成/更新 `AGENTS.md`；`/fix [<symptom>]` 先查根因、确认后修；`/feat [<feature>]` 先出最小方案与验收标准、确认后实现；`/review [<target>]` 只读审查改动、按严重级别报告发现 |
| openspec | `dsh-hiss-plugins-openspec` | 宿主 PATH 上有 `openspec` CLI；项目跑过 `openspec init` 时技能由 DSH 原生发现 | 常驻引导 + `/openspec [<request>]`：用已安装的 CLI 驱动规格驱动流程；没装就在提示段和命令里提醒用户自己安装，本包不安装、不内置 |

> **3.0.0 起** colgrep 与 codegraph 两个功能行已移除；要用 CodeGraph 的 MCP server，在 profile 的 `mcp-manager` 里声明 `codegraph serve --mcp`（由 DSH 官方连接器 Connectors 管理）。
>
> **4.0.0 起** init 与 fix 合并为 `extend`（`/init`、`/fix`、`/feat` 共用一个开关）；旧的 `dsh-hiss-plugins-init` / `-fix` 行、`./init` / `./fix` 导出子路径已移除。如果曾在 Plugins 页关过 init 或 fix，profile 的 `cordis.patch.yml` 里会留下指向旧行的 `{ id: dsh-hiss-plugins-init|dsh-hiss-plugins-fix, disabled: … }` 覆盖：删掉它（否则启动时有一条 `patch: entry … not found` 警告），这些命令会随 `dsh-hiss-plugins-extend` 一起回到开启；若仍要保持关闭，改为关掉 `dsh-hiss-plugins-extend`。
>
> **4.1.0 起** 载体行带两个设置（自动执行 `openspec init` 与 `codegraph init`），在 **Settings** 页的 `dsh-hiss-plugins` 里编辑，默认都关；`openspec` 功能行不内置任何技能或 CLI。
>
> **4.2.0 起** 全局/项目规则编辑入口合并进 **Settings** 页的 `dsh-hiss-plugins` 一节（项目规则先用下拉框选择已注册 workspace）；左侧边栏“全局设定”与 workspace 菜单“项目设定”已移除，规则存储与注入不变。
>
> **5.0.0 起** 面向 DSH `0.3.0-rc.1`（`engines.dsh`；Node 24.22.3+ / 26.13.1+）；**project-mcp 功能行、宿主 `/mcp` 命令、浏览器 `/mcp` 弹窗与 `/hiss-mcp/action` 路由已完全移除，MCP 连接改由 DSH 官方连接器（Connectors）插件提供**；旧 profile 里若留有 `dsh-hiss-plugins-project-mcp` 覆盖，请删掉该条以免启动时出现 `patch: entry ... not found` 警告；`locale/*.json` 只保留 Plugins 页的 `meta`，界面字典内联在浏览器半；包带 Plugins 页图标。
>
> **5.0.1 起** 宿主命令交给模型的提示消息不再渲染成 Chat 的“收到执行请求”turn-trigger 行；回声气泡、通用 command 卡片与命令回复不变，其他来源的 turn-trigger 不受影响。
>

细节（每个功能的前置要求、参数、限制）见 [dsh-hiss-plugins/README.md](dsh-hiss-plugins/README.md)。

## 安装

`dsh plugin` 是 pnpm 的透传（`dsh plugin --profile <p> add ...` 等于在 profile 目录里跑 `pnpm add ...`），装完会按**已安装状态**把声明了 `dsh.bundle.patch` 的依赖追加进 `dsh.profile.bundles`：

```powershell
# 从 npm 装
dsh plugin --profile web add dsh-hiss-plugins

# 从本仓 checkout 装（含尚未发布的改动；在仓库根目录执行）
dsh plugin --profile web add link:./dsh-hiss-plugins
```

装完重启 dsh。注意 profile 的 `pnpm-workspace.yaml` 带供应链策略（`minimumReleaseAge`）：**不写版本号时，刚发布的版本会被挡住**，解析到上一代。要立刻用新版本就显式写版本号（`dsh-hiss-plugins@5.0.1`），或把该版本加进 profile 的 `minimumReleaseAgeExclude`。

卸载用 `dsh plugin --profile web remove dsh-hiss-plugins`，然后重启。装坏的 profile 怎么救见 [AGENTS.md](AGENTS.md) §8。

## 管理标签（Plugins 页）

侧边栏 **Plugins**（插件）页里多出一个 `dsh-hiss-plugins` 标签，列出五条功能行和它们的开关；**Settings** 页里另有 `dsh-hiss-plugins` 一节，编辑载体行的两个自动初始化设置与全局/项目规则（项目规则用 workspace 下拉选择）：

- 开关经 host 的 `pluginManager` 远程写入 **profile 自己的** `cordis.patch.yml`（一条 `{ id, disabled }` 覆盖），只影响这个 profile；
- profile 带 HMR 时立即生效；没有 HMR 时接口返回 `restart-required`，重启 dsh 生效；
- 标签只列五条功能行 —— 载体行（`dsh-hiss-plugins`）让浏览器半被送出来并执行自动初始化设置，它要存在，管理标签和设置页才在，所以别关它。

## 全局与项目规则

规则由本插件自己保存并注入 system prompt，**不写 `AGENTS.md`**：

- **入口**：Settings 页 → `dsh-hiss-plugins`（Plugins 页的载体行详情也渲染同一节）；同一页里有“全局设定”和“项目设定”两个编辑器。
- **全局设定**：编辑一条全局规则；对所有会话生效。
- **项目设定**：下拉选择一个已注册 workspace（默认第一个），编辑该 workspace 的项目规则；只对工作目录在该 workspace 下的会话生效，嵌套 workspace 取最长路径；没有已注册 workspace 时显示空状态。
- 路由：同一 `POST /hiss-plugins/settings` 路由的 `read-rules` / `write-rules` / `list-workspaces`；`list-workspaces` 从宿主的 `workspaceRegistry.list()` 返回 `{ id, title, path }`。
- 存储：`~/.dsh/hiss-rules.json`，形如 `{ "global": "...", "projects": { "<workspace path>": "..." } }`；原子写，单条规则上限 1 MiB。
- 注入：`hiss-rules:global`（order 6）与 `hiss-rules:project`（order 7），`interpolate: false`，每次 assembly 读取进程内缓存；保存后更新缓存并在下一次 assembly 生效。每次规则读/写分发会先从磁盘重新读取最新文档再合并，因此另一个 DSH 进程之前保存的规则不会被本进程的旧缓存覆盖。
- 原生 `AGENTS.md` 仍由 DSH 自己加载，和插件规则并存；插件规则是 system prompt，不是 `AGENTS.md` 的替代。
- 限制：项目规则只覆盖已注册 workspace；store 在用户 home，不随仓库走；手动改 store 不热重载，另一进程保存的规则也不会主动刷新本进程 prompt 缓存（本进程下一次保存或重启时读到）；同一进程内的保存已串行化，两个 DSH 进程同时发起的保存仍可能以后写为准（规则 store 没有跨进程锁）。

## 开发

```powershell
pnpm install   # 根目录一次安装，全仓共享
pnpm test      # 运行全部测试（离线）
pnpm smoke     # 真实安装 + 真启动冒烟检查（需联网 + pnpm + PATH 上的 dsh）
```

在 DSH 沙箱内 `pnpm test` 可能以 `spawn EPERM` 失败 —— 沙箱禁止带管道的子进程 stdio，而 `node --test` 要为每个测试文件 spawn 子进程；这是**环境限制，不是测试失败**，改在包目录内跑 `node --test-isolation=none --test`。

### 依赖约定

插件用到的 `@deepseek-ai/*` 由**正在运行的 dsh 安装**提供，只写进 `peerDependencies`；
`devDependencies` 写精确版本供本仓安装与测试。**绝不写进 `dependencies`** —— 那会让 pnpm
往 profile 的 `node_modules` 里塞一份自己的副本，遮蔽安装目录里的同名包；两代混装会在 ESM
链接期报错，连宿主自己的核心行一起炸掉，`dsh` 直接起不来。规则与症状见 `AGENTS.md` §3.4 与
§6；`test/manifest.test.js` 会守住这条不变量，`pnpm smoke` 能复现整类故障。

当前面向的运行时是 **`0.3.0-rc.1`**，本包统一声明 `^0.3.0-rc.1`（五个 peer 一次改齐），并用 `engines.dsh` 声明同一个范围（一旦声明 `engines.dsh`，宿主只认它）。注意 `^` 对预发布
版本的语义：`^0.1.5-rc.2`、`^0.1.7-alpha.1`、`^0.2.0-rc.2` 都**不**匹配 `0.3.0-rc.1`（semver 只在元组相同时
放行预发布），所以换代次时**必须**同步改 `peerDependencies` 与 `devDependencies` —— 只留旧范围
会让 peer 解析失败。代码接缝（`ctx.shell.execute()`→`result()`、`ctx.sandbox.confine(argv,
policy, signal)`、`ctx.sandboxPolicy.resolve`、`ctx.tools.register`/`defineTool`、`ctx.plugin`）由守卫测试守住形状（已知变动：0.1.7 的接缝改名；0.2.3 把工具清单从 `ctx.tools.schemas(scope)` 改成 `ctx.tools.getAll(scope)`——见 `AGENTS.md` §4）。

## 发布

推一个 `dsh-hiss-plugins@<版本>` tag 即可：CI（[`.github/workflows/publish.yml`](.github/workflows/publish.yml)，Windows runner）解析 tag、
跑全量测试，再用 **npm trusted publishing（OIDC，无需任何 token/secret）** 发布这一个包。

```powershell
git tag dsh-hiss-plugins@5.0.1        # 必须与 dsh-hiss-plugins/package.json 的 version 逐字一致
git push origin dsh-hiss-plugins@5.0.1
```

tag 名里没有的包不会被发布；tag 与 manifest 不一致、或目录不存在时，工作流在发布前就失败
（可先本地验一遍：`node scripts/resolve-tag.mjs dsh-hiss-plugins@5.0.1`）。

**首次使用前**，在 npmjs.com 上为 `dsh-hiss-plugins` 配置 trusted publisher：
Package → Settings → Trusted Publisher → GitHub Actions，填组织 `hilariouhiss`、仓库 `dsh-hiss-plugins`、
workflow 文件名 `publish.yml`。配好之后 CI 不再需要 `NPM_TOKEN`。

手工发布（不走 CI，需先 `npm login`）：

```powershell
pnpm run publish:dsh-hiss-plugins
```

## 新增功能

本仓只发一个包，新增的是**包里的功能行**：`lib/<feature>/` + `exports` 子路径 + `cordis.patch.yml` 里一条**顶层行** + 浏览器半的开关 + 测试。步骤与不变量见 [AGENTS.md](AGENTS.md) §5。
