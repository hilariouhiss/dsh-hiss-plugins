# dsh-hiss-work

一个 DeepSeek Harness **bundle 插件**（v1.0.0）。安装一个包得到一个常开插件行 `dsh-hiss-work`，它挂载全部功能：**统一工作流**（Superpowers 方法 + OpenSpec 规格流程）、**ponytail**、**扩展命令**（`/init`、`/fix`、`/feat`、`/review`）与 **`/simplify` 精简技能**、Windows **Git Bash**、包内第一方 **`hiss-cli`**、随包 **CodeGraph** MCP、用途**子智能体**与合并汇报、插件**规则**，以及一个 Always/Smart/Off 项目初始化设置。核心功能没有开关；Settings 的附加功能组有三个默认开启的开关。版本变更见 [CHANGELOG.md](CHANGELOG.md)。

## 安装与升级

```powershell
dsh plugin --profile web add dsh-hiss-work
# 或从 checkout：dsh plugin --profile web add link:./dsh-hiss-work
```

安装/更新后重启 DSH。

从 `dsh-hiss-plugins` 升级（不兼容）：

1. 安装 `dsh-hiss-work`，然后移除旧包 `dsh-hiss-plugins`；旧包的行覆盖不再对应任何条目，可一并删除。
2. 旧配置无需手工迁移：新文件不存在时，插件只读回退到 `~/.dsh/hiss-plugins.json` 与 `~/.dsh/hiss-rules.json`；首次保存写入新文件，旧文件永不修改或删除。
3. 项目内已有的 `.dsh-hiss-plugins/migration-backup/` 不再读写；新的备份写入 `.dsh-hiss-work/migration-backup/`。

从更早的 `openspec` 预览版升级时还要注意 CLI 改名（不兼容）：斜杠命令 `/openspec` 改为 `/hiss`，13 个项目级技能名 `openspec` / `openspec-*` 改为 `hiss` / `hiss-*`，项目目录 `openspec/` 改为 `.hiss/`、变更元数据 `.openspec.yaml` 改为 `.hiss.yaml`；旧目录与旧元数据不再被读取，需要手工迁移或重新 `hiss-cli init`。

## 一行常开插件

`cordis.patch.yml` 只插入一行 `dsh-hiss-work`（顶层行，绝不包进 `cordis:group`）。`lib/index.js` 不声明必需注入，每个功能通过 `ctx.inject` 挂载自己需要的服务：缺少某个可选服务时只失去对应功能，其余照常工作。

| 功能 | 挂载内容 |
|---|---|
| 工作流 | `hiss-work:workflow` 提示段、统一技能包、`/hiss`、冲突项目级技能迁移 |
| ponytail | 6 个技能、`hiss-work:ponytail` 提示段、`/ponytail lite\|full\|ultra\|off` |
| 扩展命令 | `/init`、`/fix`、`/feat`、`/review`，以及 `hiss-fix`、`hiss-feat`、`hiss-review`、`hiss-init`、`simplify` 技能 |
| Git Bash | Windows 上在自己的 shell realm 中提供宿主 `bash` 工具，不替换宿主根 `shell` |
| CodeGraph | 随包 MCP server 与 `hiss-work:codegraph` 引导 |
| 子智能体 | 用途配置、工具可用性限制、合并汇报、`hiss-work:subagents-catalog` 提示段 |
| 规则与设置 | `hiss-work:rules-global` / `hiss-work:rules-project` 提示段、`/hiss-work/settings` 路由、Settings 页 |
| 初始化 | `hiss-work:init-guidance` 提示段与 `always` 模式的后台初始化 |

Git Bash 的 realm 在运行时用 `ctx.isolate("shell").isolate("settings")` 创建，只在 Windows 且解析到 Git for Windows 时挂载；解析失败时记一条警告、不挂载任何东西。

## 命令与技能

- `/init`：按阶段定位目标、收集证据、选择内容并写入、验证 `AGENTS.md`；不接受参数。识别到创建或更新 `AGENTS.md` 的自然语言意图时自动加载 `hiss-init` 技能。
- `/fix [symptom]`、`/feat [feature]`：始终使用统一分级提示（定位根因 / 理解需求 → 探索方案 → 选择 → 实施验证），不设例行确认，只在需要用户决定时问一个具体问题。识别到修复或新增功能的自然语言意图时自动加载 `hiss-fix` / `hiss-feat` 技能。
- `/review [target]`：只读审查并报告，不修改文件。识别到审查意图时自动加载 `hiss-review` 技能。
- `/simplify [target or focus]`：用户与模型都可调用的精简技能；保留含义、行为、公共契约与有意义的覆盖。
- `/hiss [request]`：显式选择完整规格流程，提示中携带包内 `hiss-cli` 的绝对命令。
- `/ponytail [lite|full|ultra|off]`：切换懒人模式等级；`off` 关闭。
- `/workflow status`（或无参数）：报告工作流始终开启。`/workflow on|off` 不再存在，返回用法错误。
- `/workflow migrate [--apply]`：只读预览或执行旧工作流产物迁移；`--apply` 先把原文件备份到 `.dsh-hiss-work/migration-backup/<UTC-timestamp>/`，不提交 git。

自动技能 `hiss-fix`、`hiss-feat`、`hiss-review`、`hiss-init` 仅模型可调用；`simplify` 同时支持用户与模型调用。

## 统一工作流：按任务复杂度选择流程

模型先判断任务本身的风险和耦合，而不是按文件数或行数：

- **Direct**：明确、局部、易回退；直接改并跑最相关检查，不写规格或计划。
- **Focused**：单一模块内有范围的小功能或缺陷；对话里给最小方案，按需 TDD/排障，不创建持久文档。
- **Full change**：改外部契约、公共 API/CLI/配置、持久数据/迁移、跨模块或安全/权限/并发风险，或用户明确要求规格/计划；只有这里使用 OpenSpec 的 proposal/spec/design/tasks，并独占规划产物。

工作流也按自然语言意图启动：请求明确匹配模型可调用的 workflow 技能描述时，模型直接用 `skill` 工具加载并执行，不要求用户输入斜杠命令；显式命令和直接指令优先，普通提问、解释或没有明确匹配时不强制套用流程。

插件激活时，会把项目级 `.agents/skills`、`.dsh/skills` 中与插件技能同名的条目（目录包需含 `SKILL.md`，也处理顶层 `.md`）原样移动到项目内 `.dsh-hiss-work/migration-backup/<UTC-timestamp>/`，保留原相对路径；不覆盖已有备份、不动无关技能、不删除备份。

## 第一方 hiss-cli

`bin/hiss-cli.js` + `lib/hiss-cli/` 是包内第一方实现（OpenSpec 规格流程的 CLI）：只用 Node 内置模块，不联网，不查 `PATH`，不需要全局安装。模型与后台初始化都通过 `lib/workflow/hiss-cli.js` 生成的绝对命令调用：

```
"<宿主 node>" "<已安装包>/bin/hiss-cli.js" <命令> [选项]
```

命令集：`init [path]`、`context`、`list [--specs]`、`show <item> [--type change|spec] [--no-scenarios]`、`status --change <name>`、`instructions <artifact|create|apply|archive> [--change <name>]`（仅 `create` 可省略 `--change`）、`new change <name>`、`validate [item] [--all] [--specs] [--strict]`、`archive <name>`、`sync specs`、`version`。每个命令都支持 `--json`；无法继续时返回 `{ ok: false, error: { code, message, recovery } }` 并以非零状态退出。

磁盘契约：`.hiss/config.yaml`、`.hiss/specs/<capability>/spec.md`、`.hiss/changes/<name>/{.hiss.yaml,proposal.md,design.md,tasks.md,specs/<capability>/spec.md}`、`.hiss/changes/archive/<YYYY-MM-DD>-<name>/`；delta 段头 `## Purpose` 与 `## ADDED|MODIFIED|REMOVED|RENAMED Requirements`。只识别 `.hiss/` 与 `.hiss.yaml`，旧的 `openspec/` 目录与 `.openspec.yaml` 既不会读取也不会写入。

`init` 创建 `.hiss/`（含 `config.yaml`、`specs/`、`changes/`、`changes/archive/`）并写入内容为 `*` 的 `.hiss/.gitignore`，让该目录整体忽略自己，不改项目根 `.gitignore`；已初始化的根（`.hiss/config.yaml` 已存在）不写任何文件，既有 `.hiss/.gitignore` 不会被覆盖。本仓库自身的 `.hiss/` 是需要入库跟踪的规格树：`.hiss/.gitignore` 内容为 `*` 且已入库跟踪，新增 `.hiss/` 文件必须 `git add -f`。

不实现：store、workset、lifecycle、preset、feedback、dashboard、config profile、独立 `install`、指令文件 `update`。根解析取最近的含 `.hiss/` 的祖先目录，只有 `init` 会创建根。

## 技能包与上游同步

运行时注册的是 `lib/skills/<name>/` 下的第一方派生技能（29 个：10 个 Superpowers、6 个 Ponytail、13 个 OpenSpec）。Superpowers 与 Ponytail 沿用上游名称；OpenSpec 派生的 13 个注册为 `hiss`、`hiss-explore`、`hiss-propose`、`hiss-new-change`、`hiss-continue-change`、`hiss-ff-change`、`hiss-update-change`、`hiss-apply-change`、`hiss-verify-change`、`hiss-sync-specs`、`hiss-archive-change`、`hiss-bulk-archive-change`、`hiss-onboard`（上游名 `openspec` / `openspec-*` 只留在基线里）。上游原样基线保留在 `upstream/<source>/<name>/`，只用于出处与同步，运行时永不注册、也不应手改。

派生规则：

- Superpowers：`superpowers:<skill>` 引用改为插件的裸技能名；创建或依赖 `docs/superpowers` 规格/计划与 `.superpowers/` 规划草稿的指示改为走统一工作流；宿主相关的技能目录与市场安装步骤改为 DSH 等价说法。
- Ponytail：第三方宿主的安装、市场与更新说明改为“随 dsh-hiss-work 内置”；`/ponytail` 等级切换保留。
- OpenSpec：删除 store、workset、lifecycle、preset、feedback、dashboard、config profile 分支；去掉“若该技能已安装”的条件（13 个技能始终一起提供）；命令示例改用 `hiss-cli`、路径改用 `.hiss/`、交叉引用改用 `hiss-*`，剩余命令都在第一方 CLI 的命令集内；初始化许可指向插件的初始化引导。CLI 前缀提示仍由运行时生成，技能文件不硬编码路径；方法名 OpenSpec 与上游署名保留。

`upstream.lock.json` 按来源记录固定的上游版本或提交，并按技能的注册名记录 `base`（派生所依据的基线哈希）与 `derived`（`lib/skills/<name>` 的哈希）；OpenSpec 来源的注册名与上游基线名通过 `hiss` ↔ `openspec`、`hiss-<x>` ↔ `openspec-<x>` 映射。

```powershell
node scripts/sync-upstream.mjs --check              # 离线校验基线与派生哈希
node scripts/sync-upstream.mjs superpowers <git-ref>
node scripts/sync-upstream.mjs ponytail <git-ref>
node scripts/sync-upstream.mjs openspec <version>   # 临时目录解包，只取技能模板
node scripts/sync-upstream.mjs --accept <skill...>  # 移植完成后确认基线与派生哈希
node scripts/sync-upstream.mjs --notices            # 重新生成 THIRD_PARTY_NOTICES.md
```

同步只在开发期执行；运行中的 DSH 绝不下载或升级任何东西。`<source> <ref>` 只刷新基线并打印变动技能的改动文件与 `SKILL.md` 的有界差异，不改派生技能；`--check` 在基线或派生哈希与锁不一致时点名技能并以非零状态退出。署名与许可见 `upstream/<source>/NOTICE.md` 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 附加功能：提交规范与变更历史

Settings → `dsh-hiss-work` → **附加功能（Extras）** 共有三个默认开启的开关，保存到 `~/.dsh/hiss-work.json`。本节是两个提交规范开关，第三个 `autoAgentsMd` 见下一节：

- `conventionalCommits`（Conventional Commits）：提交信息使用 [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) 风格。
- `keepAChangelog`（Keep a Changelog）：按 [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) 维护 `CHANGELOG.md`。

开关即时生效，无需重启。关闭某一项后，对应提示段为空、对应技能从技能目录移除；关闭 `conventionalCommits` 时还会移除受管的 `commit-msg` 钩子。重新开启即恢复。两项均为缺失或损坏时读取为开启。

**常驻规则**

- `hiss-work:conventional-commits`：提交信息写成 `<type>[optional scope][!]: <description>`；`feat` 用于新功能、`fix` 用于修复；可选正文与头部之间空一行；破坏性变更用 `!` 或 `BREAKING CHANGE:` 脚注标记。
- `hiss-work:keep-a-changelog`：维护 `CHANGELOG.md`；顶部保留 `Unreleased`；人类可读的条目按 `Added`、`Changed`、`Deprecated`、`Removed`、`Fixed`、`Security` 分组；版本标题带 ISO `YYYY-MM-DD` 日期，最新版本在前；每个值得注意的用户可见变更都要有记录。

**技能**：`conventional-commits` 与 `keep-a-changelog` 仅模型可调用（`modelInvocable: true`、`userInvocable: false`），分别随对应开关注册或移除；没有新增斜杠命令。

**校验器 `hiss-check`**（`bin/hiss-check.js` + `lib/conventions/`，只用 Node 内置模块，不联网，不查 `PATH`）：

```powershell
hiss-check commit-msg <file> [--settings <path>] [--json]   # 校验提交信息；- 表示 stdin
hiss-check changelog [path] [--json]                        # 校验 CHANGELOG.md 结构（默认 ./CHANGELOG.md）
hiss-check version
```

- 提交类型限定为小写 `feat`、`fix`、`docs`、`style`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`、`revert`；可选 scope 不含空白；描述非空；正文前必须空行；`breaking change` 脚注必须写成大写 `BREAKING CHANGE: <text>` 或 `BREAKING-CHANGE: <text>`；`#` 注释行与 git scissors 之后的内容忽略；`Merge `、`Revert "`、`fixup! `、`squash! `、`amend! ` 开头的自动生成头部直接放行。有效设置中 `conventionalCommits` 为 `false` 时直接通过（`skipped: true`）。
- 变更日志要求 `# Changelog` 标题；版本标题 `## [Unreleased]` 或 `## [<semver>] - <YYYY-MM-DD>`（可带 `[YANKED]`）；`Unreleased` 无日期且在最前；发布版本日期为真实日历日期、不重复、按 SemVer 最新在前；`###` 只能是六类且非空、同类不重复；发布版本至少有一类条目；允许开头说明文字与末尾链接定义 `[label]: url`。
- 退出码：`0` 通过、`1` 校验失败（输出文件名、行号与规则）、`2` 用法错误；`--json` 输出 `{ ok, command, skipped?, errors }`。

**受管 git 钩子**：`conventionalCommits` 开启时，插件为每个在线会话所在 git 仓库的有效 hooks 目录（`git rev-parse --git-path hooks`，兼容 worktree 与 `core.hooksPath`）安装或更新带标记 `# dsh-hiss-work managed commit-msg hook` 的 `commit-msg`：插件激活时对已有会话、每个新会话创建时、以及开关打开后同步。钩子用宿主 Node 与包内 `hiss-check` 的绝对路径校验提交信息，不合规时以非零退出让 git 中止提交；设置关闭时直接放行。关闭 `conventionalCommits` 会从在线会话的仓库删除受管钩子（只删带标记的文件）。已有非受管 `commit-msg` 钩子永不覆盖、不修改，只记警告；非 git 目录跳过；钩子写入或删除失败只记日志，不影响插件与会话。

## 附加功能：AGENTS.md 自动维护

第三个开关 `autoAgentsMd`（“自动维护 AGENTS.md” / “Maintain AGENTS.md automatically”，默认开启）让插件在会话打开时检查仓库，只在 `AGENTS.md` 缺失或仓库结构自上次维护后发生变化时，把现有 `/init` 流程交给模型自动执行。它不直接写文件、不新增技能或斜杠命令，复用 `/init` 的命令提示与 `hiss-init` 技能。

**何时检查**：插件激活时对已有会话、每次 `agent/created`、以及开关打开后对在线会话。项目根取会话工作目录最近的含 `.git` 的祖先目录，没有则用工作目录本身。`sandboxPolicy` 解析为 `read-only` 的会话跳过且不改状态；检查或投递失败只记 `dsh-hiss-work:` 警告，不影响插件与会话。关闭开关后不检查、不排队、不写状态，已有 `AGENTS.md` 与状态保持不动。

**仓库指纹**（SHA-256）：版本常量 + 项目根下三层以内清单/配置文件的相对路径与内容（`package.json`、`pnpm-workspace.yaml`、`pyproject.toml`、`Cargo.toml`、`go.mod`、`Makefile`、`justfile`、`Taskfile.yml`、`Taskfile.yaml`、`composer.json`、`Gemfile`；跳过 `.git`、`node_modules`、`.hiss`、`.dsh-hiss-work`、`.codegraph`、`.superpowers`、`.pnpm-store`、`dist`、`build`、`out`、`coverage`、`.next`、`.nuxt`、`.venv`、`venv`、`__pycache__`、`.cache`、`.idea`、`.vscode`）+ 项目根顶层条目名排序。不含 `AGENTS.md` 自身、时间戳与环境文件，因此模型写入 `AGENTS.md` 不会改变指纹，只有清单脚本或顶层布局变化才会触发下一次维护。

**状态与流转**：状态保存在 `~/.dsh/hiss-work/agents-md.json`，按项目绝对路径记录 `{ fingerprint, agentsHash, status: "pending"|"done", attempts, queuedAt }`；读取时缺失或损坏按空处理，写入用临时文件加原子改名。检查时：

- `done` 且指纹相同：不排队、不写状态。
- `pending` 且指纹相同：`AGENTS.md` 哈希已变化（模型更新了文件）→ 记为 `done`；文件仍缺失（`agentsHash: null`）→ 后续会话继续排队；文件存在但哈希未变 → 最多再排队重试一次（`attempts` 1→2），仍不变则记为 `done`，在指纹变化前不再排队。
- 其他情况（无记录、指纹变化、或 `done` 属于旧指纹）：排队并把条目记为 `pending`，带上当前指纹与 `AGENTS.md` 哈希（缺失为 `null`）。

**排队的提示**：插件向会话投递一条持久 follow-up 消息（来源 `{ kind: "agents-md", form: "notice", summary: "…" }`），文本点名项目根与 `<根>/AGENTS.md`，说明文件缺失或仓库已变化，要求模型按下方 `/init` 流程立即创建或就地更新 `AGENTS.md`，只改该文件、不提交、不设例行确认。浏览器半把 `agents-md` 来源的消息像命令提示一样隐藏，不显示用户气泡或命令芯片。同一进程内检查串行执行，多个会话同时打开同一项目不会重复排队。

## 设置与规则

Settings 页的 `dsh-hiss-work` 一节包含：

- **初始化**：`always` / `smart` / `off`，保存到 `~/.dsh/hiss-work.json` 的 `initMode`。
- **附加功能**：`conventionalCommits`、`keepAChangelog` 与 `autoAgentsMd` 三个复选框（默认开启），见前两节。
- **子智能体**：合并汇报比例 `subagentReportRatio`（1–100，默认 80）与可增删的用途子智能体列表（名称、模型、工具可用性、调用描述、提示词），保存在同一文件的 `subagents`。
- **全局规则 / 项目规则**：保存在 `~/.dsh/hiss-work-rules.json`，注入 `hiss-work:rules-global`（order 6）与 `hiss-work:rules-project`（order 7），不写 `AGENTS.md`。

浏览器半只贡献这一节，不再贡献 Plugins 页标签页。路由 `POST /hiss-work/settings` 保持原有动作（`read`、`set`、`read-rules`、`write-rules`、`list-workspaces`）与 4 MiB 请求体上限。

`initMode`：

- `always`：新会话打开缺少产物的可写项目时，后台用随包命令初始化 `.codegraph` 与 `.hiss`；沿用会话沙箱、只读跳过、跨进程项目锁、后台不阻塞、失败只记日志。
- `smart`：不启动后台初始化；系统提示把该设置作为一次性授权，让模型按任务分别决定是否运行随包初始化，无需再次询问。CodeGraph 只在缺少 `.codegraph` 且任务需要结构探索时考虑；OpenSpec 规格只在缺少 `.hiss/` 且任务是 Full change 或用户明确要求时用 `hiss-cli init` 初始化。只读会话跳过，不绕过沙箱。
- `off`：不后台初始化，也不指导模型主动初始化；用户明确要求时仍可运行随包初始化。缺省、损坏或无法识别的值都读取为 `off`。

旧文档的 `autoInitOpenspec` 与 `autoInitCodegraph` 都为 `true` 时读取为 `always`，其他组合读取为 `off`；文件里同时有合法 `initMode` 时以新值为准。保存只写 `initMode`。

### 用途子智能体

- **名称**：模型的调用标识，同时作为子智能体实例名；小写字母开头，仅含小写字母、数字和连字符，最多 32 字符，不能是 `lead`，列表内唯一；同父重名时自动追加 `-2`、`-3`…。
- **模型**：每项可选一个模型，或保留“宿主默认（不覆盖）”。已保存但当前目录不提供的模型仍保留显示并标注不可用。
- **工具可用性**：只读、只读 + 联网、可读可写、可读可写 + 联网、全部（默认）。限制通过工具集掩码与运行时守卫执行；受限预设默认拒绝未识别的 MCP/自定义工具。
- **调用描述**：一句话告诉模型该子智能体适合处理什么；名称与描述进入系统提示词，提示词与模型设置不暴露给父模型。
- **提示词**：非空时前置到发给该子智能体的任务提示词之前。

“添加常用子智能体”提供 5 个内置模板：`code-reviewer`、`explorer`、`debugger`、`test-engineer`、`doc-writer`；模板默认将审查/探索设为只读，调试/测试/文档设为可读可写。

**合并汇报**：按直接父智能体收集父交付的子智能体激活，每个收集组在启动时快照当前比例；组内已启动 `N` 个、已返回且未汇报 `K` 个，当 `K × 100 ≥ 比例 × N` 时把已返回的 `K` 个结果按启动顺序合成一条通知发送，其余完成后直接汇报。子智能体直接发给父智能体的消息不经过批处理；调用方自行交付的激活原样透传。

## 随包 CodeGraph

`@colbymchenry/codegraph@1.6.7` 是唯一的第三方运行时依赖。`lib/codegraph/cli.js` 只从插件自己的依赖树定位平台可执行文件与参数，不查 `PATH`、不调用全局 `codegraph`、不触发其网络自愈下载；平台包缺失时给出明确错误。

激活时自动挂载随包 MCP server（`serve --mcp --no-telemetry`）：有 `mcpManager` 时注册为 `codegraph`，名称被占用时注册为 `codegraph_bundled` 并把引导指向实际命名空间；没有管理器时直接用 `@deepseek-ai/dsh-mcp-client` 挂载。`hiss-work:codegraph` 引导把当前会话工作区作为 `projectPath` 传给模型。

## 已知边界

- DSH 的技能优先级是项目级高于插件 runtime、runtime 高于用户级。插件的派生技能覆盖同名用户级副本；项目目录里另放的同名技能仍不能被 runtime 覆盖（冲突条目由迁移移入备份）。OpenSpec 派生技能与自动工作流技能使用 `hiss` / `hiss-` 前缀名，避免覆盖用户级常见同名技能；`/simplify` 沿用既有 runtime 名称。
- 工作流编排是模型指令与技能注册层面的，不是文件系统强制拦截；模型仍可能误判复杂度、意图或写出额外文件。
- 第一方 `hiss-cli` 只实现插件技能用到的命令集；需要 store、workset、lifecycle、preset、dashboard 等能力的项目应继续使用官方 OpenSpec CLI。祖先链上无关的 `.hiss/` 目录也会被当作根。
- `.hiss/.gitignore` 只在 `hiss-cli init` 新建根时写入，之后不会被自动补写或覆盖；需要让规格入库跟踪的项目自行删除它并用 `git add -f` 纳入版本控制。
- 提交规范校验只针对提交信息；`keepAChangelog` 规则与 `hiss-check changelog` 不挂 git 钩子，也不会自动改写 `CHANGELOG.md`。提交类型白名单固定为上文常见集合，不读取 commitlint 配置；校验器不自动修正消息。
- AGENTS.md 自动维护通过排队模型 follow-up 执行，不是插件直接改写文件：会消耗一次模型回合，且要求会话可写与模型愿意更新；指纹只覆盖清单与顶层布局，不比较文档语义变化；首次为已有项目启用时必然触发一次检查。
- 用途子智能体的模型覆盖依赖后端声明 `agentOptions` 能力；不支持的后端只应用名称和提示词。工具可用性限制只作用于进程内 spawn/fork 子智能体；受限预设中的 shell 命令仍可能访问网络。
- CodeGraph 平台 bundle 体积较大（当前 win32-x64 解包约 277 MB），由安装时的可选依赖提供；缺少对应平台包时 CodeGraph MCP 记录警告且不启动，其余功能继续工作。
- 插件支持 DSH `^0.3.0-rc.1 || ^0.4.0-alpha.1`（`engines.dsh` 单独决定兼容性，当前在 `0.4.0-alpha.1` 上验证）与 Node `^24.22.3 || >=26.13.1`；`@deepseek-ai/*` 只进 peer/dev，开发与测试固定在 `0.4.0-alpha.1`。

## 开发与测试

```powershell
pnpm install
pnpm test                       # 离线；根脚本跑所有包测试与 tag 解析测试
pnpm check:upstream             # 离线核对基线与派生技能哈希
```

在 DSH 沙箱内 `pnpm test` 若因子进程限制报 `spawn EPERM`，在包目录运行 `node --test-isolation=none --test`。测试离线，不依赖全局 `hiss-cli`、`openspec` 或全局 `codegraph`。实现保持纯 JS + JSDoc、ESM、TAB、双引号、分号、LF。发布前按仓库约定走 `node scripts/smoke-profile.mjs` 真实安装冒烟。
