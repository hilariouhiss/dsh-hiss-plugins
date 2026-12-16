# dsh-hiss-plugins

DeepSeek Harness（DSH）插件仓库。唯一发布包 `dsh-hiss-plugins`（v5.1.0）把四个可独立开关的功能打成一个 bundle：git-bash、workflow、ponytail、extend，另带载体行、管理标签和 Settings 规则/初始化设置。

| 功能 | 行 id | 说明 |
|---|---|---|
| workflow | `dsh-hiss-plugins-workflow` | 统一 Superpowers 工程方法与 OpenSpec 规格流程；随包固定 `@fission-ai/openspec@2.4.1` CLI 与选定技能快照；按 Direct / Focused / Full change 自适应选择流程，完整变更才落 OpenSpec 产物 |
| gitbash | `dsh-hiss-plugins-gitbash` | Windows 上的 Git Bash shell 与 `bash` 工具；非 Windows 默认禁用 |
| ponytail | `dsh-hiss-plugins-ponytail` | ponytail 采纳提示与 `/ponytail` 级别切换 |
| extend | `dsh-hiss-plugins-extend` | `/init`、`/fix`、`/feat`、`/review`、`/simplify`；workflow 同时开启时 `/fix`、`/feat` 联动统一工作流，关闭时退回独立提示 |

v5.1.0 将旧的 `dsh-hiss-plugins-superpowers` 与 `dsh-hiss-plugins-openspec` 两行合并为顶层 `dsh-hiss-plugins-workflow`。旧 profile 的两条覆盖成为孤儿，升级时删除；原先关闭任一旧功能的用户应关闭新的 workflow 开关（默认开）。行 ID 与导出变更见包内 README。

## 安装与升级

```powershell
dsh plugin --profile web add dsh-hiss-plugins@5.1.0
# 或从 checkout：dsh plugin --profile web add link:./dsh-hiss-plugins
```

安装/更新后重启 DSH。随包 CLI 不需要另装；项目已有全局 OpenSpec 或 Superpowers 时，插件不修改它们。旧用户级 Superpowers 技能通常被 workflow 的 runtime 同名技能覆盖。升级前若在 profile 的 `cordis.patch.yml` 留有旧行覆盖，删掉：

```yaml
- id: dsh-hiss-plugins-superpowers
  disabled: ...
- id: dsh-hiss-plugins-openspec
  disabled: ...
```

## 工作方式

workflow 不是让每个任务走完整 OpenSpec。常驻规则与 `hiss-workflow` 技能要求模型先判断内在复杂度：Direct 直接改并跑窄检查；Focused 在对话里给最小方案并按需 TDD/排障；只有外部契约、跨模块、持久数据/迁移、安全权限、高不确定性或明确要求规格时才使用 OpenSpec。只有完整变更写 OpenSpec proposal/spec/design/tasks，且不再产生 Superpowers 计划/设计文件。

workflow 的 runtime 技能覆盖当前 15 个用户级 Superpowers 名称；开启时还会把项目级 `.agents/skills`、`.dsh/skills` 下的冲突 Superpowers、`openspec-*`、`hiss-workflow` 条目原样移入项目内 `.dsh-hiss-plugins/migration-backup/<UTC-timestamp>/`，避免项目技能覆盖统一流程。`/workflow on` 先清理当前会话项目再启用；插件激活时清理已有会话项目并监听新会话。无关技能不移动，不删除备份。

`/feat`、`/fix` 仍由 extend 注册：两个行同时开启时调用时联动统一分级与确认门槛；关闭 workflow 后恢复独立提示。`/init`、`/review` 不参与联动。`/simplify [target or focus]` 由 extend 提供为仅用户可调用的 runtime 技能，经 DSH 原生 `/技能名` 路径加载；不带参数时处理当前任务及其直接相关文件，不依赖 workflow。

## `/workflow` 命令

`/workflow` 由载体行注册，关闭 workflow 后仍可用：`/workflow status`（或裸命令）查看；`/workflow on`、`/workflow off` 经宿主 pluginManager 持久化启停，效果与 Plugins 开关一致（无 HMR 的 profile 需重启）。

`/workflow migrate` 只读盘点已有 `openspec/`、`docs/superpowers/specs`、`docs/superpowers/plans`、`.superpowers/`、项目级冲突技能和 `AGENTS.md` 引用，报告迁移方案并等待确认；`/workflow migrate --apply` 先在项目内 `.dsh-hiss-plugins/migration-backup/<UTC-timestamp>/` 备份，再转换活跃规划为 OpenSpec 产物、移动冲突技能，不覆盖已有 OpenSpec、不删除备份、不自动提交。迁移由模型按协议执行，具体细节与边界见 [包 README](dsh-hiss-plugins/README.md)。

OpenSpec CLI 与依赖在 `dsh-hiss-plugins/vendor/openspec/`；锁定版本、快照摘要见 `dsh-hiss-plugins/upstream.lock.json`，第三方许可见 `dsh-hiss-plugins/THIRD_PARTY_NOTICES.md`。普通 OpenSpec 指令/模板更新随固定 CLI 升级一起生效；原样保留的 Superpowers 工程技能可在审核后同步，被替代的规划技能需人工评估。开发期命令：

```powershell
node scripts/sync-upstream.mjs --check
node scripts/sync-upstream.mjs openspec <exact-version>
node scripts/sync-upstream.mjs superpowers <git-ref>
```

运行时绝不联网自动更新。完整职责、技能覆盖边界与设置/规则说明见 [包 README](dsh-hiss-plugins/README.md)。

## 开发

```powershell
pnpm install
pnpm test                  # 离线全量测试；沙箱内如 spawn EPERM 用包目录的 node --test-isolation=none --test
pnpm check:upstream        # 离线校验随包 CLI 和技能快照
pnpm smoke                 # 真实安装 + 启动冒烟（需联网、pnpm、dsh）
```

本仓没有 lint、format、typecheck 或 build 脚本。宿主 `@deepseek-ai/*` 只能声明在 peerDependencies 与 devDependencies，不能进入 dependencies；随包 OpenSpec 的依赖是显式 vendor 的独立闭包，不参与宿主解析。发布 tag 必须与包版本一致，CI 在 Windows 上运行测试后发布。
