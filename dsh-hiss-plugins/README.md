# dsh-hiss-plugins

一个 DeepSeek Harness **bundle 插件**，把五个功能装在一个包里：**git-bash**（Windows 上的 Git Bash shell）、**superpowers**（superpowers 技能常驻引导）、**ponytail**（ponytail 采纳提示与 `/ponytail` 等级切换）、**extend**（宿主扩展命令：`/init` 写 `AGENTS.md`、`/fix` 先查根因再修、`/feat` 先出方案再实现、`/review` 只读审查）、**openspec**（检测宿主 `openspec` CLI，把规格驱动流程接进会话）。五个功能各占一条顶层行，可以在 **Plugins 页**里单独开关；包还带一个管理标签，就挂在那个页面上。载体行另有两个自动初始化设置与插件自持的全局/项目规则（都在 **Settings 页**的 `dsh-hiss-plugins` 一节里编辑），规则作为 system prompt 注入，不写入 `AGENTS.md`。

安装后对 `web`、`headless` 等任意 profile 的**所有 preset、所有会话**生效。

## 六条行与五个开关

`cordis.patch.yml` 只做一件事：`insert` 六条**顶层行**。宿主用 `name`（模块说明符）解析模块，用 `id` 记住开关状态。

| 行 id | 模块 | 作用 | 默认 |
|---|---|---|---|
| `dsh-hiss-plugins` | `dsh-hiss-plugins` | 载体行：让浏览器半（管理标签 + 设置页）被送出，并执行两个自动初始化设置 | 开 |
| `dsh-hiss-plugins-gitbash` | `dsh-hiss-plugins/gitbash` | Windows 上接入 Git Bash：提供 `ctx.shell` + 宿主 `bash` 工具 | 非 Windows 关 |
| `dsh-hiss-plugins-superpowers` | `dsh-hiss-plugins/superpowers` | superpowers 技能常驻引导：任何回复前先检查有没有适用的技能，有就先加载（技能集本身由 DSH 原生发现） | 开 |
| `dsh-hiss-plugins-ponytail` | `dsh-hiss-plugins/ponytail` | ponytail 采纳提示（随等级变化）+ 宿主 `/ponytail` 等级命令 | 开 |
| `dsh-hiss-plugins-extend` | `dsh-hiss-plugins/extend` | 宿主扩展命令：`/init`、`/fix`、`/feat`、`/review` 共用一个开关 | 开 |
| `dsh-hiss-plugins-openspec` | `dsh-hiss-plugins/openspec` | OpenSpec 常驻引导 + `/openspec` 命令；用宿主已安装的 `openspec` CLI，未安装则提醒 | 开 |

**五条功能行就是 Plugins 页里那五个开关。** 载体行不在标签的开关列表里 —— 它让浏览器半被送进页面并执行自动初始化设置；关掉它，管理标签、设置页（含规则编辑）和自动初始化都会消失。

包图标 `icon.svg` 同时通过 `exports["./icon"]`（载体行）与 `exports["./<feature>/icon"]`（五条功能行）导出：Plugins 页的包卡片和每一行显示同一枚家族徽标（六边形外壳 + 中心载体节点）。

**3.0.0 起** colgrep 与 codegraph 两个功能行已移除；CodeGraph 的 MCP server 改为在 profile 的 `mcp-manager` 里声明（`codegraph serve --mcp`），由 DSH 官方连接器（Connectors）管理。

**4.1.0 起** 新增 `openspec` 功能行，载体行新增两个设置（自动执行 `openspec init` 与 `codegraph init`，默认都关）；旧 `@hilariouhiss/dsh-openspec` 包不再需要，`openspec` 的 workflow 由宿主 CLI 与项目自己的 `.agents/skills` 提供。

**5.0.0 起** 面向 DSH `0.3.0-rc.1`（`engines.dsh`，Node 24.22.3+）；**project-mcp 功能行、宿主 `/mcp` 命令、浏览器 `/mcp` 弹窗与 `/hiss-mcp/action` 路由已全部移除**，MCP 连接统一由 DSH 官方连接器（Connectors）插件提供；旧 profile 的 `cordis.patch.yml` 里若留有 `dsh-hiss-plugins-project-mcp` 覆盖，请删掉该条以免启动时出现 `patch: entry ... not found` 警告；`locale/*.json` 只保留 Plugins 页的 `meta`，界面字典内联在浏览器半；补了包图标。

**5.0.1 起** 宿主命令交给模型的提示消息不再渲染成 Chat 的“收到执行请求”turn-trigger 行；回声气泡、通用 command 卡片与命令回复不变，其他来源的 turn-trigger 不受影响。

**4.2.0 起** 全局/项目规则编辑入口合并到 **Settings 页**的 `dsh-hiss-plugins` 一节：项目规则先用下拉框选择一个已注册 workspace（默认第一个），再编辑；左侧边栏“全局设定”与 workspace 菜单“项目设定”已移除。规则存储、workspace 路径匹配与 system prompt 注入的行为不变。

**4.0.0 起** init 与 fix 合并为 `extend`（`/init`、`/fix`、`/feat` 共用一个开关）；旧的 `dsh-hiss-plugins-init` / `-fix` 行与 `./init` / `./fix` 导出子路径已移除。升级前若在 Plugins 页关过 init 或 fix，profile 的 `cordis.patch.yml` 里会留下指向旧行的 `{ id: dsh-hiss-plugins-init|dsh-hiss-plugins-fix, disabled: … }` 覆盖：删掉它（否则启动时有一条 `patch: entry … not found` 警告），三条命令会随 `dsh-hiss-plugins-extend` 回到开启；若仍要保持关闭，改为关掉 `dsh-hiss-plugins-extend`。

为什么必须是顶层行：插件管理器只为「组合后的 patch 里存在同 `id`、同 `name`，且挂载后父 entry 就是 profile 的 `include`」的行持久化开关。包在 `cordis:group` 里的子行在 `listPlugins()` 里被判为 `unaddressable`，**永远不会有开关**。所以这里没有组：git-bash 行把 realm 隔离写在自己身上（见下）。

## 开关如何持久化

管理标签通过 host 的 `pluginManager` 远程调用读写开关：

- 取行：`await ctx.remote.pluginManager.listPlugins()`；写开关：`await ctx.remote.pluginManager.setPluginEnabled(entryId, enabled)`。
- 宿主把 `{ id: <行 id>, disabled: <bool> }` 覆盖写进 **profile 自己的** `cordis.patch.yml`（保留注释、原子写）—— 只影响这个 profile，不动包内的 `cordis.patch.yml`，所以升级/重装不会丢开关。
- **带 HMR 的 profile 立即生效**（远程结果 `application: "applied"`）；**没有 HMR 的 profile 返回 `application: "restart-required"`（`restartReason: "no-hmr"`），重启 dsh 才生效**。
- 行不可开关时，`listPlugins()` 会给出 `readOnlyReason`：`unaddressable`（不是顶层行 / 名字对不上）或 `management-required`（插件管理器自己的行或受保护模块）。
- 关掉一条功能行只是让那条行不激活：其余功能行不受影响，管理标签仍在（载体行开着）。

## 安装 / 卸载

```powershell
dsh plugin --profile web add dsh-hiss-plugins
# 或从本仓 checkout：dsh plugin --profile web add link:./dsh-hiss-plugins
```

把 `web` 换成你的 profile 名（例如 `headless`），然后**重启 dsh**。`dsh plugin` 会把本包装进 profile 的 `node_modules`；因为 `package.json` 声明了 `dsh.bundle.patch`，profile 的 bundle 列表会自动追加 `dsh-hiss-plugins`，重启后六条行一起激活。

```powershell
dsh plugin --profile web remove dsh-hiss-plugins
```

也要重启。单个功能不想用，不必卸载：在 Plugins 页里关掉那一行即可。

## 管理标签（浏览器半）

Plugins 页（侧边栏 **插件**）里多出一个 `dsh-hiss-plugins` 标签，列出上面五条功能行与它们的开关。Settings 页里另有 `dsh-hiss-plugins` 一节，编辑载体行的两个自动初始化设置与插件自持的全局/项目规则（项目规则用 workspace 下拉选择）；这一节也出现在本包的插件详情页。

- 浏览器半是 **`lib/client.js`** —— 手写的 lazy-CJS bundle，没有构建步骤：`window.__ModuleLoader__.load({ id: "dsh-hiss-plugins", factory })` 只注册工厂，模块体（slot 注册、locale 字典）在首次被 require 时执行。`id` 必须逐字等于包名（客户端图里的行 id 就是包名）。
- `package.json` 里 `dsh.client.platform = "web"`、`exports["./client"]` 指向 `lib/client.js`；客户端模块系统按 Loader 行扫描，**只有本包有行挂载，这个文件才会被送进浏览器**。
- 标签注册进 Plugins 页声明的 `plugins.tab` list slot（`ctx.slots.inject("plugins.tab", …)`），排在页面自己的「已安装」标签之后；文案来自包内的 `locale/*.json`。
- `exports.inject` 是浏览器侧**服务名**（`slots`、`locale`、`remote`、`remote.pluginManager`、`uiConversation`）；远程调用形如 `ctx.remote.<命名空间>.<方法>`，命名空间就是 host 侧服务名。
- 浏览器半还注册**本包宿主命令的回显**（`ctx.uiConversation.events.register` + `conversation.chat.node` 的 `hiss-command` 渲染器）：把 `/init`、`/fix`、`/feat`、`/review`、`/openspec`、`/ponytail` 的 `command/run` 画成一条右对齐的用户气泡——`/命令` 是宿主命令 chip，后面的参数是普通文本，和 DSH 自己为 `/goal` 做的输入回显同一招。宿主命令本身只留下通用 command 卡片（命令名 + 结果），没有用户气泡；回显节点不是 `command` 节点，所以会话还没有 `turn/start` 时整段对话不会被当 blank 隐藏（`isActive` 只认非 `command` 节点）。结果仍由通用 command 卡片和命令回复渲染。 宿主命令交给模型的提示消息作为非 user 消息会另起一条“收到执行请求”的 turn-trigger 行；浏览器半用一个 `exclusive` 的 `hiss-command-prompt` 投影把它从 chat 目标里隐去（回声气泡、通用 command 卡片和命令回复照常显示），其他来源的 turn-trigger 不受影响。
- `dsh.client.inject` 列的是**其它浏览器半的包名**（`@deepseek-ai/dsh-api-remotes`、`@deepseek-ai/dsh-client-modules`）—— 浏览器侧的图依赖，不是 npm 依赖。

## git-bash 行为什么自带 realm 隔离

`dsh-hiss-plugins-gitbash` 这一行写着自己的 `isolate`：

```yaml
- id: dsh-hiss-plugins-gitbash
  name: 'dsh-hiss-plugins/gitbash'
  disabled: !!js process.platform !== 'win32'
  isolate:
    shell: true
    settings: true
```

- **为什么不替换宿主的 `shell` 行**：`ctx.shell` 在 Windows 上已由 `pwsh-sandbox` 提供。替换它会连 `pwsh` 工具一起劫持（一个跑 bash 的 PowerShell 工具），并使所有声明 `tool-pwsh` 的预设失效。`isolate: { shell: true }` 让 loader 给这一行一份**私有** `shell` 实例：宿主的 `pwsh-sandbox` 继续供给根 realm，所有既有行与预设解析到的还是它。
- **为什么 `bash` 工具必须待在同一个 realm**：`@deepseek-ai/dsh-tool-bash` 消费 `ctx.shell`，留在 provider 的 realm 之外会解析到宿主的 pwsh 执行器，`bash` 工具就跑成了 PowerShell。这一行的模块同时挂执行器与这个工具，两半共用一个 realm。
- **为什么连 `settings` 一起隔离**：早期宿主代次的 `dsh-bash-sandbox` → `dsh-bash-local` 构造函数会注册共享的 `shell` 设置命名空间；宿主执行器已经注册过时，`ctx.settings.register` 对重复注册是 fail loud。当前 `0.3.0-rc.1` 的宿主执行器已不再注册它，但这一行仍保留 `isolate.settings`，作为对早期代次的历史兼容，也防止该注册以后回来时再次碰撞；设置界面里的 `shell` 段仍归宿主执行器。
- **为什么是一个顶层行而不是一个 realm 组**：组里的子行对插件管理器不可寻址，永远拿不到开关（见上）。所以隔离写在这一行自己的 `isolate` 上。
- 行上的 `disabled: !!js process.platform !== 'win32'` 只在非 Windows 上默认禁用；它是 `!!js` 值，宿主写开关覆盖时不会与它比较，所以用户在 Windows 上的显式开关照样持久化。

## 功能：git-bash

在 Windows 上把 **Git Bash** 接入 DSH，成为一个一级 shell：注册 `bash` 模型工具（`bash -c`），由 Git for Windows 的 `bash.exe` 真实执行（工具进入 global `tools` 层，与其它功能同机制）。

**为什么需要它**：Windows 上 DSH 自带的 shell 工具是 `pwsh`（PowerShell）；想让智能体跑 shell 脚本、`grep`/`sed`/`ls` 那一套，需要 bash。而 Windows 上直接找 `bash` 有两个坑：① PATH 上的 `bash` 通常是 **WSL** 的 `C:\Windows\System32\bash.exe` —— 它跑在 Linux 虚拟机里，`cwd`、路径、文件系统全都不是 Git Bash 的那一套；② DSH 在 Windows 上的文件沙箱用**受限令牌**（write-restricted token）包裹每条命令，而 MSYS2 运行时启动时需要创建带用户 SID 的命名对象，受限令牌必然拒绝。本插件解决第 1 点（解析出真正的 Git for Windows `bash.exe`），并如实登记第 2 点的后果。

**三种权限模式下的行为**：宿主原有的三档权限模式语义完全不变 —— 本插件不替换 `pwsh-sandbox`，不改任何沙箱行，`pwsh` 工具与文件沙箱一切照旧。差别只在于 `bash` 工具能在哪一档下真正跑起来：

| 会话权限模式 | `bash` 工具的行为 | `pwsh` 工具 |
|---|---|---|
| 完全权限 `danger-full-access` | 直接运行 Git Bash（不套沙箱），一切正常 | 照旧 |
| 工作区内修改 `workspace-write` | MSYS2 无法在受限令牌下启动 → 结果返回 `[sandbox: file access denied under workspace-write mode]` 与升级提示；模型可用 `sandbox_permissions: "danger-full-access"` + 一句 `justification` **单次升级**（走正常审批），批准后 Git Bash 真正执行 | 照旧（受限、可用） |
| 仅可查看 `read-only` | 同上（受限令牌一样无法启动 MSYS2），升级路径相同 | 照旧 |

也就是说：**想不受打扰地用 Git Bash，就把会话权限切到「完全权限」**；留在受限模式时，PowerShell 仍是可用的受限 shell，Git Bash 通过按次审批的升级路径使用。这是沙箱的边界，不是插件的取舍 —— 插件不绕过它。受限模式下 `bash` 调用失败时的真实 stderr 形如：

```text
      0 [main] bash (16432) C:\Software\Git\bin\..\usr\bin\bash.exe: *** fatal error -
      couldn't create signal pipe, Win32 error 5
[sandbox: file access denied under workspace-write mode]
```

插件把这条启动失败**登记为沙箱拒绝特征**（该行文本 + 非零退出码），因此框架会用标准拒绝面与同轮升级提示呈现它，而不是抛一个看不懂的崩溃；同时在 stderr 末尾追加一句成因说明。

**前置要求**：Windows（非 win32 平台该行默认禁用，零影响）；已安装 [Git for Windows](https://git-scm.com/download/win)，且能按下列任一方式被解析到：

1. 环境变量 `DSH_GIT_BASH` 指向 `bash.exe`（优先级最高，非标准/便携安装用这个）；
2. 环境变量 `GIT_ROOT` / `GIT_INSTALL_ROOT` 指向安装根目录；
3. PATH 里有 `<安装根>\cmd\git.exe`、`<安装根>\bin\git.exe` 或 `<安装根>\usr\bin\git.exe`（标准安装或便携版 Git for Windows 都会带上）；
4. 默认安装位置：`%ProgramFiles%\Git`、`%ProgramFiles(x86)%\Git`、`%LOCALAPPDATA%\Programs\Git`。

解析只认 Git for Windows 的目录结构（`bin/bash.exe` 旁边有 `cmd/git.exe` 或 `usr/bin/bash.exe`），所以 `System32`、`WindowsApps` 里的 WSL 启动器**永远不会**被当成 Git Bash。`DSH_GIT_BASH` / `GIT_ROOT` 指错了会直接报错而不是悄悄回退 —— 避免跑成另一个 shell。

解析成功时执行器输出一行 info 级日志（形如 `confined shell git bash = <路径>`，是否出现取决于该 profile 的日志等级）。解析失败只写一条 warn 级日志并让这一行保持 inactive（不注册 `bash` 工具，也不会悄悄回退到别的 shell），DSH 与插件树照常启动；日志里点名失败原因（例如 `DSH_GIT_BASH points at a missing file (or a directory): C:\Definitely\Not\Here\bash.exe`），这一行的 `dsh-gitbash: the row stays inactive:` 前缀也会出现。

验证：任一会话里让智能体执行 `bash -c "uname -o; pwd"`。完全权限下应返回 `Msys` 与 `/c/...` 形式的路径（WSL 会是 `GNU/Linux` 与 `/mnt/c/...`）。

**配置**：只有两个环境变量（在启动 dsh 之前设置），没有配置文件。

| 变量 | 作用 |
|---|---|
| `DSH_GIT_BASH` | 直接指定要执行的 `bash.exe`（最高优先级） |
| `GIT_ROOT` / `GIT_INSTALL_ROOT` | 指定 Git for Windows 安装根目录 |

**工作原理**（细节见 `cordis.patch.yml` 与该行的模块）：`lib/gitbash/index.js` 是一个组合根 —— 它把执行器（`createGitBashExecutor(SandboxBashExecutor)`，注册 `ctx.shell`）与宿主 `bash` 工具（`@deepseek-ai/dsh-tool-bash`，消费 `ctx.shell`）一起挂进这一行自己的 realm。执行器继承 `dsh-bash-sandbox` 的 `SandboxBashExecutor`（复用 DSH 自己的沙箱分类、后台进程事实、超时/溢出/清理机制），只覆写三处（`program` getter、`execute`、`confine`；`confine` 为异步三参；`test/gitbash/` 打到真实基类，把接缝钉在当前运行时代次 `0.3.0-rc.1` 上）：

- `confine()`：把继承来的 `bash` 换成解析出的绝对路径，并把 MSYS2 启动失败追加进 `denialSignatures`。提供方的 `ctx.sandbox.confine` 是**异步**的且接受取消信号，所以这里必须 `await` 并把信号透传（把 Promise 当对象展开会丢掉整个 argv）；前台与后台都经这条路径分类，判定一致。
- `program` getter：父类的非受限路径用 `this.program.executable` 拼 `bash -c` —— Windows 上那正是 WSL 启动器。返回 `{ dialect: "bash", executable: <解析出的 bash.exe> }` 就把 argv 形状留给基类，宿主多拼一个参数或改变准备回调都不会再静默退回 PATH。
- `execute()`：公开入口解析出的是**进程句柄**而非结算结果，所以给受限模式的启动失败补成因说明要包在 `result()` 上。

**`0.2.1-alpha.4` 起的新依赖**：同一 realm 内消费 `ctx.shell` 的 `@deepseek-ai/dsh-tool-bash` 在这一代把 `workingDirectory` 加进了 `inject`（`resolveWorkdir` 改从 `await ctx.workingDirectory.ensure(agent, signal)` 取 cwd，工具输出 DTO 多了 `cwd`）。这一行只隔离 `shell` / `settings`，所以该服务仍从根 realm 解析（`dsh-base` 的 `working-directory` 行）—— 根 realm 里没有它时，`bash` 工具会**静默不激活**（`inject` 不满足的行只是不启动，不报错）。

**排错**：

| 症状 | 处理 |
|---|---|
| 启动日志报 `no Git for Windows installation found` | 装 Git for Windows，或设 `DSH_GIT_BASH` 指向 `bash.exe` |
| 日志报 `DSH_GIT_BASH points at a missing file` | 变量值写错了（要求完整文件路径，不是目录） |
| `bash` 工具每次都被判沙箱拒绝 | 正常：受限令牌无法启动 MSYS2。把会话切到「完全权限」，或让模型按提示单次升级（需审批） |
| 工具列表里没有 `bash` | 非 Windows 平台（该行默认禁用）；或执行器构造失败 —— 看启动日志里该行输出 |
| 想把 Git Bash 完全替代 PowerShell | 在你自己复制的 preset 里禁用 `tool-pwsh` 即可（本插件不替你做：受限模式下它就是唯一能跑的 shell） |

**限制**：

- **受限模式跑不了 Git Bash** —— MSYS2 与写受限令牌的冲突是操作系统层面的，插件不绕过。仅「完全权限」可直接运行。
- **不替换 PowerShell** —— `pwsh` 工具与文件沙箱保持原样；本插件是**新增**一个 bash shell。
- **后台任务失败时没有成因附加行** —— 拒绝标记与升级提示对前后台一致，但追加的那句成因说明只在前台结果里（后台读的是子进程原始增量）。
- **只解析常规 Git for Windows / PortableGit 布局** —— 从 PATH 解析时识别 `<根>\cmd`、`<根>\bin` 与 `<根>\usr\bin` 下的 `git.exe`，并校验 `<根>\bin\bash.exe` 布局；其它自定义布局请显式设 `DSH_GIT_BASH`。
- **依赖宿主包内部接缝** —— 执行器继承 `dsh-bash-sandbox` 的 `confine(command, policy)`。DSH 升级若改动该形状，插件会失效（`test/gitbash/` 里的接线断言会在契约变化时暴露）。

## 功能：superpowers（常驻引导）

把 superpowers 技能集的**常驻引导**接回来：只注册一个全局提示词段 `superpowers:adoption`（`order: 5`，排在人格前缀之后、各策略与工具段之前）。段文本是上游 bootstrap 原文，外层包着 `<EXTREMELY_IMPORTANT>`；技能从插件里移出来后有两处必须改，也写在这里 —— 技能改用裸名寻址、技能集没装时忽略本段：

- **任何回复或动作之前**先检查有没有适用的 superpowers 技能，有就先调 `skill` 工具加载；
- 过程类技能（`brainstorming`、`systematic-debugging`）先于实现类技能；
- 技能用**裸 kebab-case 名**寻址（`brainstorming`、`writing-plans`、`test-driven-development`、`verification-before-completion`），不是上游的 `superpowers:<name>` 形式；
- 技能目录里没有任何 superpowers 技能时，忽略这一段；
- 完整指令在 `using-superpowers` 技能里，用 `skill` 工具加载。

没有技能 provider，没有命令。系统提示词每回合重新组装，所以这条常驻指令在上下文压缩之后依然在。

**技能本身由 DSH 原生发现**：它们就在被扫描的技能根里（`dsh-skill-filesystem` 的 `user-agents` 根，默认共享根 `~/.agents/skills`，rank 500），本插件不安装、不内置、不搬运任何技能文件。上游把「回答前先查技能」这条指令放进会话启动钩子，而 DSH 不读插件的 hook 文件 —— 缺的只有这条**常驻指令**，这也正是这个功能行存在的理由。

前置要求：superpowers 技能集装在一个 DSH 会扫描的技能根里（本机惯例是共享根 `~/.agents/skills`）。

验证：重启后给一个会命中 superpowers 技能的任务，看模型是否先调 `skill` 再动手。技能集没装时这段引导按它自己的判据被忽略，不影响其它行。

## 功能：ponytail（采纳提示与 /ponytail 等级切换）

把 ponytail 技能集的**等级状态**接回来：一个全局提示词段 `ponytail:adoption`（`order: 5`）加一个宿主命令 `/ponytail`。

- **提示词段随等级变化**：等级为 `off` 时文本是空串（等于不注入）；否则是采纳提示（任何编码任务 —— 写、改、重构、修、评审、选依赖 —— 先用 `skill` 工具加载 `ponytail` 技能并按它执行）再加当前等级。当前等级写进文本里，所以重启后默认等级重新生效时这段话仍然是真的。
- **`/ponytail` 命令**（本插件注册的宿主命令，跟同名的 `ponytail` 技能是两回事）：参数取 `lite` / `full` / `ultra` / `off`，不带参数等于 `full`。
  - `lite` / `full` / `ultra`：把该 agent 的等级设为这一档，**并立刻把渲染好的 `ponytail` SKILL.md 正文作为一条持久 user 消息交给模型**（下一步就读到），返回 `Ponytail mode set to <level>.`；
  - `off`：关掉该 agent 的等级，并注入一条「忽略 ponytail 指令」的消息，返回 `Ponytail off.`（不需要技能在场）；
  - 其它输入：返回用法错误 `Usage: /ponytail [lite|full|ultra|off]`，**不改任何状态**；
  - `ponytail` 技能缺失或读不出来：返回错误，**不改任何状态** —— 等级不能设在一个模型执行不了的技能上。
- **默认等级**按上游的顺序解析：`PONYTAIL_DEFAULT_MODE` 环境变量 → `%APPDATA%\ponytail\config.json`（非 Windows：`$XDG_CONFIG_HOME` 或 `~/.config` 下的 `ponytail/config.json`）里的 `defaultMode` → `full`。配置缺失、读不了、坏 JSON、值非法都不是错误，直接往下走。
- **等级状态在进程内、按 agent 分开（WeakMap），不落盘**：`/ponytail` 的设定在 dsh 重启后回到默认等级；要持久就写环境变量或配置文件。
- 输入框里敲 `/` 会出现**两条 `ponytail`**：宿主命令（本插件注册，用来切等级）和 `ponytail` 技能（DSH 原生发现，用来加载技能正文）；`/ponytail-review` 这类手势本来就由 `dsh-tool-skill` 原生处理。

**技能本身由 DSH 原生发现**：`ponytail`、`ponytail-review` 等技能就在被扫描的技能根里（默认共享根 `~/.agents/skills`，rank 500），本插件不安装、不内置任何技能，也不为每个技能注册命令。缺的只有等级 —— 一个让技能持续在线的常驻提示，和一个改变它施加力度的开关。

前置要求：`ponytail` 技能装在一个 DSH 会扫描的技能根里（本机惯例是共享根 `~/.agents/skills`）。

验证：`/ponytail ultra` 后给一个编码任务，模型应加载 `ponytail` 技能并按 ultra 档执行；`/ponytail off` 后该提示词段变空。

## 功能：extend（扩展命令：/init、/fix、/feat、/review）

一个功能行、一个开关注册四条宿主命令。四条命令都只把一段固定的、非 user 来源的指令经 `invocation.agent.followup(createUserMessage(...))` 交给模型（聊天里显示为折叠的 turn-trigger 卡片，展开可见完整指令；用户发出的 `/命令 参数` 本身由浏览器半回显成一条用户气泡，见「管理标签（浏览器半）」）；插件本身不读文件、不改代码，阅读/检索/写入都走智能体已有的工具。指令留在会话历史里（resume/fork 可重读），但默认折叠，指令本身不会变成一大段用户气泡。`/init` 需要会话工作目录，用**可选**的 `ctx.inject(["workingDirectory"])` 注册：profile 缺这个服务时只丢 `/init`，`/fix`、`/feat` 与 `/review` 照常。

### `/init`：读项目生成 AGENTS.md

- **目标位置**：从会话工作目录向上找最近的、含 `.git` 的祖先目录作为项目根，写 `<项目根>/AGENTS.md`；找不到 `.git` 时用工作目录本身。
- **已有文件按增量合并**：先读 `AGENTS.md`，保留仍然正确的内容与维护者手写的规则，只删除错误或重复的部分并说明删了什么。没有 `AGENTS.md` 但有 `CLAUDE.md` / `AGENT.md` 时，读它作为上下文、新建 `AGENTS.md`，不改写旧文件。
- **命令必须有证据**：只允许记录 manifest、脚本、Makefile、CI 文件或文档里真实存在的命令；提示词明确禁止编造命令/路径/脚本名/版本，也禁止为了“发现”事实去跑安装、构建、测试、网络或破坏性命令。
- **结构**：项目概览、安装/首次运行、构建/测试/lint（含单测跑法）、架构地图、仓库特有约定、测试要求、Git/PR 规则、安全与陷阱；没有内容的段直接省略。目标 80–150 行，约 200 行是硬上限；用仓库现有文档的语言写；不写泛泛而谈的建议、不抄 README、不含密钥或个人路径。
- **完成前自检**：重新从磁盘读文件，逐条核对命令、路径、环境变量和配置名；确认文件回答了“怎么装、怎么验、核心代码在哪、什么不能碰”，并报告无法确认或刻意省略的内容。
- 命令**不接受参数**（`/init foo` 返回 `Usage: /init (no arguments)`），也不提交任何改动。
- 提示词在 `lib/extend/init-prompt.js`（纯逻辑、无宿主导入），命令接缝在 `lib/extend/index.js`（source 为 `{ kind: "init", form: "notice", summary: "Generate or update AGENTS.md" }`）。

### `/fix [<symptom>]`：先查根因，确认后再修

- **可选参数**：`/fix <描述>` 把症状写进指令；不带参数时使用当前会话里正在讨论的问题；会话里看不出来时，模型应先问症状、期望行为和复现步骤，而不是猜。
- **本轮只诊断**：读实现、调用方、测试、配置、日志；找到产生症状的机制而不是症状出现的位置；给出文件/行号、命令输出或测试名作为证据；列出排除的假设，并区分“已验证”和“怀疑”。证据不足时说明缺什么并提问。
- **报告格式**：症状与复现、根因与证据、建议修复（最小改动、涉及文件/函数、验证测试）、风险（影响面、边界、不覆盖的部分）、置信度。
- **确认门槛**：本轮禁止编辑/写入文件、跑格式化或代码生成、改 git 状态、实施修复；只读检查与复现用的失败测试可以跑。报告后结束回合，问用户是否应用修复，等明确确认；问题或评论不算确认。确认后才改代码、跑检查、汇报改动。
- **不注册任何工具，也不读写状态**：确认就是用户的下一条消息；不需要按钮或额外 UI。它是指令级约束，不是硬性只读锁 —— 需要硬性只读时仍用 plan mode。
- 指令在 `lib/extend/fix-prompt.js`（纯逻辑、无宿主导入），命令接缝在 `lib/extend/index.js`（source 为 `{ kind: "fix", form: "notice", summary: "Diagnose the root cause before fixing" }`）。

### `/feat [<feature>]`：先出方案，确认后再实现

- **可选参数**：`/feat <描述>` 把功能请求写进指令；不带参数时使用当前会话里正在讨论的功能；会话里看不出来时，模型应先问功能、期望行为和验收标准，然后停下，而不是猜范围。
- **本轮只规划**：读这个功能会碰到的入口、调用方、测试、配置与 `AGENTS.md`；证据落到文件/行号；给出最小方案（改哪些文件/函数、数据或 API/CLI 形状、要不要新依赖、兼容与迁移、非目标、风险）；给出 3–6 条验收标准、每条对应的测试（文件/用例/命令）与完成前必须跑的检查。
- **确认门槛**：本轮禁止编辑/写入文件、装依赖、跑格式化或代码生成、改 git 状态、实施功能；只读检查可以跑。报告后结束回合，问是否按方案开工，等明确确认；问题或评论不算确认。确认后才按方案实现（测试先行）、跑检查、汇报改动。
- 指令在 `lib/extend/feat-prompt.js`（纯逻辑、无宿主导入），命令接缝在 `lib/extend/index.js`（source 为 `{ kind: "feat", form: "notice", summary: "Plan the feature before implementing" }`）。

### `/review [<target>]`：只读审查，报告发现

- **可选参数**：`/review <target>` 把目标写进指令（branch、commit range、PR 链接、文件或目录）；目标是已有文件或目录而不是一次改动时，按现有代码本身审查，不套用 diff/baseline 步骤。不带参数时审查未提交改动（staged/unstaged/相关 untracked），没有改动时审查最后一个提交；会话里已有讨论中的改动则用它。
- **本轮只审查**：先声明范围与基线，再读 diff 之外的调用方、测试、配置与文档；已有代码目标跳过 diff/baseline 步骤。按正确性、风险、规模、缺测试、设计与文档、lean 的顺序找问题；每条发现必须有具体失败案例，并区分已验证与怀疑；没有证据不报。
- **报告格式**：`What this change does:` 两三句；`Must fix` / `Should fix` / `Nice to have` 分组、编号、`file:line`、问题、具体案例、最小修复、跳过后果；结尾 `Verdict`、适用时 `Lean`、`Not checked`；无发现则 `Looks good. Ship.`。
- **确认门槛**：本轮禁止编辑/写入文件、跑格式化或代码生成、改 git 状态、实施修复，也禁止安装或升级依赖以及运行会重写快照或其他仓库文件的命令；现有检查与测试可以跑，但可能写出构建产物或快照，所以这是指令级只读约束，不是硬沙箱，也不承诺工作区一个字节都不变。报告后结束回合，问是否应用修复并等明确确认；问题或评论不算确认。
- **审查技能/子 agent 可选**：技能目录里有 `ponytail-review` 或项目审查技能时，只加载**审查**技能的清单，不加载 `requesting-code-review` 这类“请求审查”的流程；清单若要求修问题就不执行该部分。大 diff 可交给 fresh reviewer 子 agent（给 base/head SHA、需求和报告格式，并明确要求它不修改任何东西），主 agent 复核其发现；覆盖不了时如实写 `Not checked`。
- 指令在 `lib/extend/review-prompt.js`（纯逻辑、无宿主导入），命令接缝在 `lib/extend/index.js`（source 为 `{ kind: "review", form: "notice", summary: "Review the changes without editing them" }`）。

前置要求：无 —— 只用宿主已有的 `commands` 服务与 `@deepseek-ai/dsh-llm` 的 `createUserMessage`；`/init` 另用可选的 `workingDirectory`。

验证：`/init` 在任意项目里读仓库并写出 `AGENTS.md`；`/fix` 先给根因报告且不修改文件，回复“修吧”后才修；`/feat` 先给方案与验收标准且不修改文件，回复“按这个做”后才实现并跑检查；`/review` 只给发现与 `Verdict`，指令禁止编辑源码/配置、安装升级依赖或改 git 状态；若运行现有测试，测试自身可能写构建产物或快照，不能把工作区不变当作硬保证；带 target 时审查该范围，已有代码目标按代码本身审查。

## 功能：openspec（宿主 CLI 集成）

把 OpenSpec 的规格驱动流程接进会话，但**不内置任何 OpenSpec 内容**：workflow 与技能文件都在宿主机上 —— `openspec` CLI 由用户自己安装，项目里 `openspec init --tools dsh` 生成的 `openspec-*` 技能由 DSH 原生发现（项目的 `.dsh/skills` 与 `.agents/skills` 都在扫描范围内）。

- **常驻提示段** `openspec:adoption`（`order: 5`）：检测宿主 PATH 上的 `openspec`。装了就告诉模型在规格/改动类工作前使用它 —— 有 `openspec-*` 技能就用 `skill` 工具加载，否则用 bash 跑 `openspec instructions --json` 并照做；`openspec list --json` / `status --all --json` / `validate` 查状态。没装则明确说“不可用”，并要求模型提醒用户自己安装、绝不代装。
- **`/openspec [<request>]` 命令**：未装时返回安装提醒（`npm install -g @fission-ai/openspec@latest`），不注入任何消息；已装时经 `agent.followup(createUserMessage(...))` 交一条非 user 来源的指令（聊天里折叠成 notice），带请求原文与 CLI 路径，让模型先 `openspec context --json` 判断项目有没有 `openspec/` 根，没有就先问、不要擅自 `openspec init`。命令**每次调用都重新检测** PATH，所以 DSH 启动后新装的 CLI 也能用。
- 插件不 spawn 任何进程、不下载、不安装、不升级、不代跑 `openspec init`；检测用 `statSync` 走 PATH（Windows 认 `PATHEXT` 里的 `.cmd/.exe`），纯逻辑在 `lib/openspec/detect.js`，文案在 `lib/openspec/prompt.js`，接缝在 `lib/openspec/index.js`。
- 项目跑过 `openspec init` 后，输入框里敲 `/` 会看到两条 `openspec`：本插件的宿主命令（启动流程、未装提醒）与 OpenSpec 原生的 `openspec` 技能（加载技能正文）—— 与 `/ponytail` 的现状一致。

前置要求：全局安装 OpenSpec CLI（`npm i -g @fission-ai/openspec`）；想用原生技能时，在项目里跑一次 `openspec init --tools dsh`。

验证：已装 CLI 时 `/openspec 给登录页加个表单` 会让模型先查 `openspec context --json`；把 PATH 里的 CLI 去掉后，提示段与 `/openspec` 都改成安装提醒。

## 设置：自动初始化（载体行）

载体行有两个开关，保存在 `~/.dsh/hiss-plugins.json`：

- **自动初始化 OpenSpec**：新会话打开的项目没有 `openspec/` 时，后台执行 `openspec init --tools dsh --no-animation --scope project`（写入 `openspec/` 与 `.agents/skills/`）。
- **自动初始化 CodeGraph**：项目没有 `.codegraph/` 时，后台执行 `codegraph init -y` 构建索引（可能耗时）。

行为：两个开关默认都关；每个项目每个进程只尝试一次，跨 DSH 进程用 `~/.dsh/hiss-init/<hash>.lock` 原子目录锁协调同一项目的初始化，命令结束或失败时释放，超过超时时间视为陈旧锁；只读会话在占用 `started` 和锁之前就跳过，不会挡住同进程后续可写会话。在 `agent/created` 里只做计划，命令在后台跑，**不阻塞会话创建**；用会话自己的沙箱策略执行，失败只写日志。设置页是浏览器半注册的 `settings.section`（Settings 页里的 `dsh-hiss-plugins` 一节，也出现在本包的插件详情页），读写走同源 `POST /hiss-plugins/settings`；宿主侧在 `lib/setup/`，纯逻辑（`settings.js`、`plan.js`、`actions.js`、`rules.js`）可离线测试。

前置要求：Web 服务器（没有 `webServer` 时设置页不可用，自动初始化照常）；`openspec` / `codegraph` 各自要求 CLI 在宿主 PATH 上（设置不会替你安装）。

## 全局与项目规则（system prompt）

规则由插件自己保存，不读写 `AGENTS.md`：

- **入口**：Settings 页 → `dsh-hiss-plugins`（本包的 `settings.section`，Plugins 页的载体行详情也渲染同一节）。同一页里有“全局设定”和“项目设定”两个编辑器。
- **项目设定**：先用下拉框选择一个已注册 workspace（默认第一个），再编辑该 workspace 的项目规则；没有已注册 workspace 时显示空状态，不提供项目编辑器。
- **路由**：同一 `POST /hiss-plugins/settings` 路由的 `read-rules` / `write-rules` / `list-workspaces`；`list-workspaces` 从宿主的 `workspaceRegistry.list()` 返回 `{ id, title, path }`，客户端不传任意路径。
- **存储**：`~/.dsh/hiss-rules.json`，`{ "global": "...", "projects": { "<canonical workspace path>": "..." } }`；原子写；单条规则上限 1 MiB。
- **注入**：`hiss-rules:global`（order 6）与 `hiss-rules:project`（order 7），`interpolate: false`。project 文本按 session 的 `header.cwd` 匹配最长 workspace 路径。
- **生效**：prompt 注入读取进程内缓存，路由保存后更新并让下一次 prompt assembly 读到新文本；不需要重启。每次规则读/写分发都先从 `~/.dsh/hiss-rules.json` 重新读取最新文档再合并，所以另一个 DSH 进程之前保存的规则不会被本进程的旧缓存覆盖。
- **边界**：项目规则只对已注册 workspace 的 session 生效；store 在用户 home，不随仓库分发；手改 store 不热重载，另一进程保存的规则也不会主动刷新本进程 prompt 缓存（本进程下一次保存或重启时读到）；同一进程内的保存已串行化，两个 DSH 进程同时发起的保存仍可能以后写为准（规则 store 没有跨进程锁）；原生 `AGENTS.md` 仍由 DSH 加载，和插件规则并存。

## 开发与测试

```powershell
pnpm install
pnpm test      # 在包目录内也可：node --test-isolation=none --test
```

结构：

```text
package.json          六条行的 bundle 声明（dsh.bundle.patch）+ 浏览器半声明（dsh.client）+ exports/files
cordis.patch.yml      六条顶层行（载体 + 五个功能）
lib/file-lock.js      跨进程原子目录锁（自动初始化互斥）
lib/index.js          载体行：挂 setup（规则 store/prompt、设置路由、自动初始化）
lib/client.js         浏览器半：Plugins 页管理标签、Settings 页（自动初始化 + 全局/项目规则与 workspace 选择器）、本包命令回显（手写 lazy-CJS，无构建步骤）
lib/gitbash/          lib/resolve.js 纯逻辑 + lib/gitbash-executor.js 执行器 + lib/index.js 组合根
lib/superpowers/      常驻引导提示词段（只注册 systemPrompt 段，不导入宿主包）
lib/ponytail/         lib/mode.js 纯逻辑（等级解析与默认值）+ lib/index.js 提示词段与 /ponytail 命令
lib/extend/           lib/*-prompt.js 纯逻辑（/init、/fix、/feat、/review 指令正文）+ lib/index.js 命令接缝
lib/openspec/         lib/detect.js 纯逻辑（PATH/PATHEXT 查找）+ lib/prompt.js 纯逻辑（引导与指令正文）+ lib/index.js 命令接缝
lib/setup/            lib/rules.js 纯逻辑（规则 store、路径匹配、prompt 文本、分发与 workspace 列表）+ lib/settings.js 纯逻辑（开关文档）+ lib/plan.js 纯逻辑（项目根与初始化计划）+ lib/actions.js 纯逻辑（设置路由分发）+ lib/index.js 接线（规则 prompt/路由、设置路由 + 自动初始化）
locale/*.json         管理标签、设置页与规则编辑器的文案字典
test/                 node:test：<feature>/ 五个目录 + setup/（含 rules）+ manifest / patch / client / file-lock 契约测试
```

`lib/gitbash/resolve.js`、`lib/ponytail/mode.js`、`lib/extend/init-prompt.js`、`lib/extend/fix-prompt.js`、`lib/extend/feat-prompt.js`、`lib/extend/review-prompt.js` 与 `lib/setup/rules.js` 刻意不导入任何宿主包，所以这些纯逻辑分支可以在没有 dsh 安装的环境里完整跑测试；宿主接缝由各功能的 `index.js` 承担。浏览器半用 fake `window.__ModuleLoader__` + fake `ctx` 测注册与远程调用，不启动浏览器。测试全部离线，不联网、不依赖外部 CLI。

## 发布（给维护者）

```powershell
git tag dsh-hiss-plugins@5.0.1        # 必须与本目录 package.json 的 version 逐字一致
git push origin dsh-hiss-plugins@5.0.1
```

CI（`.github/workflows/publish.yml`，Windows runner）解析 tag、跑全量测试，再用 **npm trusted publishing（OIDC，无需任何 token）** 发布；包内 `prepublishOnly` 会再跑一次 `npm test`。手工发布：`npm publish`（`publishConfig.access` 已设为 public），发版前先 `node ../scripts/smoke-profile.mjs` 走一遍真实安装 + 真启动。发布新版本前记得递增 `package.json` 的 `version`。

## 许可与来源

MIT，见 [LICENSE](LICENSE)。本包不内置任何外部工具；MCP 连接由 DSH 官方连接器插件管理。沙箱行为、拒绝方言与升级流程均来自 DSH 自身（`@deepseek-ai/dsh-shell` / `dsh-bash-sandbox` / `dsh-sandbox-*`），git-bash 功能只提供执行器接线与 Git Bash 解析。

> `@deepseek-ai/dsh-bash-sandbox`、`@deepseek-ai/dsh-tool-bash`、`@deepseek-ai/dsh-llm`、`@deepseek-ai/dsh-skill` 由**正在运行的 dsh 安装**提供，本包只在 `peerDependencies` 里声明（`devDependencies` 供本仓安装与测试）。**不要**把它们写进 `dependencies` —— 那会让 pnpm 往 profile 里塞一份自己的副本，遮蔽安装目录里的同名包，两代混装会让整棵插件树启动失败。升级 dsh 后先跑 `node ../scripts/smoke-profile.mjs` 再发版。
