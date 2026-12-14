# 扩展命令（/init、/fix、/feat）设计

日期：2026-12-14
状态：设计已由用户批准（合并方案 + /feat 选“方案 + 确认后再实现”）；已实现（v4.0.0）

## 意图

把现在分开的 `/init`、`/fix` 两个宿主命令，和新增的 `/feat`，合并成**一个**可开关的功能：
Plugins 页里只有一个“扩展命令”开关，打开时三个命令都在，关掉时都不在。`/feat` 负责
“先出方案、等确认、再实现”，和 `/fix` 的“先报告根因、等确认、再修”对称。

## 目标

1. 功能 key / 导出子路径 / 行 id：`extend` / `dsh-hiss-plugins/extend` / `dsh-hiss-plugins-extend`。
2. 一个 host 半注册三个命令：`/init`（无参数）、`/fix [<symptom>]`、`/feat [<feature>]`。
3. `/init` 与 `/fix` 的行为、文案、source kind、成功提示保持不变。
4. `/feat <描述>` 先读代码与仓库约定，给出最小方案、触碰的文件与数据形状、验收与测试标准、
   非目标与风险；本轮不改任何文件。报告完停下等确认，确认后才按测试先行的方式实现并跑检查。
   不带参数时用当前会话正在讨论的功能；看不出来就问功能、期望行为和验收标准，然后停下。
5. 一个顶层行。`/init` 需要的 `workingDirectory` 用可选 `ctx.inject` 注册：缺它只丢 `/init`，
   `/fix` 与 `/feat` 照常。

## 非目标

- 不新增第三方依赖；不调用外部 CLI、不联网、不安装技能。
- `/feat` 不自动提交、不切分支、不发布；本轮只规划。
- 不保留 `./init`、`./fix` 两个导出子路径和两条旧行（破坏性变更，见版本）。
- 不改浏览器半的标签结构；只是少一个开关。

## 约束

- 行必须是顶层行（AGENTS.md §3.1）；插件管理器只给顶层行开关。
- `@deepseek-ai/*` 只进 peer；本功能只用 `dsh-llm` 的 `createUserMessage`（已有 peer）。
- 纯逻辑 prompt 模块不导入宿主包；`index.js` 只做命令接缝。
- 缩进 TAB、双引号、分号、import 带 `.js`、行尾 LF。
- 测试离线，不启动真实 DSH。

## 决定

- 目录：`lib/extend/index.js`（命令接缝）、`lib/extend/init-prompt.js`、`fix-prompt.js`、`feat-prompt.js`。
- `lib/extend/index.js`：`name = "extend"`，`inject = ["commands"]`；`apply` 注册 `/fix`、`/feat`，
  再用 `ctx.inject(["workingDirectory"], (cwdCtx) => cwdCtx.commands.register(/init))`。
- `/feat` 的 source：`{ kind: "feat", form: "notice", summary: "Plan the feature before implementing" }`；
  成功提示：`Planning the feature. I'll report the plan and wait for confirmation before changing anything.`
- 版本：3.0.1 → 4.0.0（删除两个可开关功能行和两个导出子路径；用户已有的 init/fix 开关状态不再有意义）。
- 旧的 `lib/init/`、`lib/fix/`、`test/init/`、`test/fix/` 全部删除，内容迁入 `extend`。
- 客户端 `FEATURES` 由六项变五项，`extend` 的描述：中文“宿主扩展命令：/init、/fix、/feat”，
  英文 “host extension commands: /init, /fix and /feat”。

## 未验证 / 风险

- 真实浏览器里的 Plugins 标签渲染没有自动化；靠 `test/client.test.js` + 重启后目视。
- `/feat` 的 prompt 质量只能靠固定断言 + 实跑一次观察，不是硬保证。
- 旧 profile 里如果手写过 `dsh-hiss-plugins-init` / `-fix` 覆盖，合并后成为孤儿；当前 web profile
  没有，文档里提示清理。
