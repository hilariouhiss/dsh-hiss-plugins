# dsh-hiss-work

DeepSeek Harness（DSH）插件仓库。pnpm 单仓，唯一发布包为 [`dsh-hiss-work`](dsh-hiss-work/README.md)（npm 同名包）。

一个常开插件行承载全部功能：统一工作流（Superpowers 方法 + OpenSpec 规格流程）、Ponytail、扩展命令、Windows Git Bash、第一方 `hiss-cli`（OpenSpec 规格流程的 CLI，项目目录 `.hiss/`）、随包 CodeGraph、用途子智能体与插件规则。功能、命令、内置技能、上游同步及已知边界统一见 [包 README](dsh-hiss-work/README.md)；版本变更见 [CHANGELOG.md](dsh-hiss-work/CHANGELOG.md)。许可与第三方来源见 [THIRD_PARTY_NOTICES.md](dsh-hiss-work/THIRD_PARTY_NOTICES.md) 和 [upstream.lock.json](dsh-hiss-work/upstream.lock.json)。

仓库自身的规格树位于 [`.hiss/`](.hiss/)（由 `hiss-cli` 读写；变更元数据为 `.hiss.yaml`；`hiss-cli init` 新建的项目目录会带自忽略的 `.hiss/.gitignore`）。

## 安装与升级

```powershell
dsh plugin --profile web add dsh-hiss-work
# 或从 checkout：dsh plugin --profile web add link:./dsh-hiss-work
```

安装/更新后重启 DSH。旧的 `dsh-hiss-plugins` 包与它的行覆盖不再生效：安装新包后移除旧包；旧的 `~/.dsh/hiss-plugins.json` 与 `~/.dsh/hiss-rules.json` 在新文件不存在时仍会被读取，迁移细节见 [包 README](dsh-hiss-work/README.md)。

## 开发与发布

开发依赖、测试、上游校验与冒烟命令见 [package.json](package.json) 和 [AGENTS.md](AGENTS.md)；发布流程见 [publish.yml](.github/workflows/publish.yml)。
