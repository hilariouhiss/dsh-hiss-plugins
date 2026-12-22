# dsh-hiss-plugins

DeepSeek Harness（DSH）插件仓库。pnpm 单仓，唯一发布包为 [`dsh-hiss-plugins`](dsh-hiss-plugins/README.md)（npm 同名包）。

功能、五条顶层行与四个开关、内置技能、随包 CodeGraph、`/workflow` 命令、上游同步及已知边界，统一见 [包 README](dsh-hiss-plugins/README.md)；版本变更见 [CHANGELOG.md](dsh-hiss-plugins/CHANGELOG.md)。许可与第三方来源见 [THIRD_PARTY_NOTICES.md](dsh-hiss-plugins/THIRD_PARTY_NOTICES.md) 和 [upstream.lock.json](dsh-hiss-plugins/upstream.lock.json)。

## 安装与升级

```powershell
dsh plugin --profile web add dsh-hiss-plugins
# 或从 checkout：dsh plugin --profile web add link:./dsh-hiss-plugins
```

安装/更新后重启 DSH；旧版本升级与旧行覆盖清理见 [包 README](dsh-hiss-plugins/README.md)。

## 开发与发布

开发依赖、测试、上游校验与冒烟命令见 [package.json](package.json) 和 [AGENTS.md](AGENTS.md)；发布流程见 [publish.yml](.github/workflows/publish.yml)。
