# Compound Engineering

[![Build Status](https://github.com/EveryInc/compound-engineering-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/EveryInc/compound-engineering-plugin/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@every-env/compound-plugin)](https://www.npmjs.com/package/@every-env/compound-plugin)

一个插件市场，主打 [Compound Engineering 插件](plugins/compound-engineering/README.md) —— 通过 AI skill 和智能体，让每一单位的工程工作都比上一次更轻松。

## 理念

**每一单位的工程工作都应该让后续工作变得更轻松，而不是更困难。**

传统开发会累积技术债务。每个功能都会增加复杂度。代码库会随着时间的推移变得越来越难以维护。

复合工程（Compound engineering）扭转了这一趋势。80% 在于规划和审查，20% 在于执行：
- 在写代码之前进行充分的规划
- 通过审查发现问题并记录学习成果
- 将知识固化以便复用
- 保持高质量，使未来的变更更容易

**了解更多**

- [完整组件参考](plugins/compound-engineering/README.md) - 所有智能体、命令、skill
- [Compound engineering: how Every codes with agents](https://every.to/chain-of-thought/compound-engineering-how-every-codes-with-agents)
- [The story behind compounding engineering](https://every.to/source-code/my-ai-had-already-fixed-the-code-before-i-saw-it)

## 工作流

```
Brainstorm -> Plan -> Work -> Review -> Compound -> Repeat
    ^
  Ideate (optional -- when you need ideas)
```

| 命令 | 用途 |
|---------|---------|
| `/ce:ideate` | 通过发散性构思和对抗性筛选，发现高影响力的项目改进点 |
| `/ce:brainstorm` | 在规划之前探索需求和方法 |
| `/ce:plan` | 将功能想法转化为详细的实施计划 |
| `/ce:work` | 使用 worktree 和任务跟踪执行计划 |
| `/ce:review` | 在合并前进行多智能体代码审查 |
| `/ce:compound` | 记录学习成果，让未来的工作更轻松 |

`/ce:brainstorm` 是主要入口 —— 它通过交互式问答将想法精炼为需求计划，并在不需要繁文缛节时自动短路。`/ce:plan` 接受来自头脑风暴的需求文档或详细想法，并将其提炼为智能体（或人类）可以执行的技术计划。

`/ce:ideate` 使用频率较低，但可以成为力量倍增器 —— 它会根据你的代码库主动提出强有力的改进想法，并可选地接受你的引导。

每个周期都会产生复利效应：头脑风暴使计划更精准，计划为未来的计划提供参考，审查能发现更多问题，模式被记录归档。

### 入门

安装后，在任何项目中运行 `/ce-setup`。它会检查你的环境，安装缺失的工具（agent-browser、gh、jq、vhs、silicon、ffmpeg），并引导项目配置。

---

## 安装

### Claude Code

```bash
/plugin marketplace add EveryInc/compound-engineering-plugin
/plugin install compound-engineering
```

### Cursor

```text
/add-plugin compound-engineering
```

### OpenCode、Codex、Droid、Pi、Gemini、Copilot、Kiro、Windsurf、OpenClaw 和 Qwen（实验性）

本仓库包含一个 Bun/TypeScript CLI，可将 Claude Code 插件转换为 OpenCode、Codex、Factory Droid、Pi、Gemini CLI、GitHub Copilot、Kiro CLI、Windsurf、OpenClaw 和 Qwen Code 格式。

```bash
# 将 compound-engineering 插件转换为 OpenCode 格式
bunx @every-env/compound-plugin install compound-engineering --to opencode

# 转换为 Codex 格式
bunx @every-env/compound-plugin install compound-engineering --to codex

# 转换为 Factory Droid 格式
bunx @every-env/compound-plugin install compound-engineering --to droid

# 转换为 Pi 格式
bunx @every-env/compound-plugin install compound-engineering --to pi

# 转换为 Gemini CLI 格式
bunx @every-env/compound-plugin install compound-engineering --to gemini

# 转换为 GitHub Copilot 格式
bunx @every-env/compound-plugin install compound-engineering --to copilot

# 转换为 Kiro CLI 格式
bunx @every-env/compound-plugin install compound-engineering --to kiro

# 转换为 OpenClaw 格式
bunx @every-env/compound-plugin install compound-engineering --to openclaw

# 转换为 Windsurf 格式（默认全局作用域）
bunx @every-env/compound-plugin install compound-engineering --to windsurf

# 转换为 Windsurf 工作区作用域
bunx @every-env/compound-plugin install compound-engineering --to windsurf --scope workspace

# 转换为 Qwen Code 格式
bunx @every-env/compound-plugin install compound-engineering --to qwen

# 自动检测已安装的工具并安装到所有目标
bunx @every-env/compound-plugin install compound-engineering --to all
```

<details>
<summary>各目标的输出格式详情</summary>

| 目标 | 输出路径 | 说明 |
|--------|------------|-------|
| `opencode` | `~/.config/opencode/` | 命令以 `.md` 文件形式存放；`opencode.json` MCP 配置进行深度合并；覆盖前会创建备份 |
| `codex` | `~/.codex/prompts` + `~/.codex/skills` | Claude 命令变为 prompt + skill 对；规范的 `ce:*` 工作流 skill 也会获得 prompt 包装器；已弃用的 `workflows:*` 别名被省略 |
| `droid` | `~/.factory/` | 工具名称映射（`Bash`->`Execute`，`Write`->`Create`）；命名空间前缀被剥离 |
| `pi` | `~/.pi/agent/` | Prompt、skill、扩展，以及用于 MCPorter 互操作的 `mcporter.json` |
| `gemini` | `.gemini/` | 从智能体生成 skill；命令以 `.toml` 形式存放；带命名空间的命令变为目录（`workflows:plan` -> `commands/workflows/plan.toml`） |
| `copilot` | `.github/` | 智能体以 `.agent.md` 形式存放，带 Copilot 前置元数据；MCP 环境变量前缀为 `COPILOT_MCP_` |
| `kiro` | `.kiro/` | 智能体为 JSON 配置 + prompt `.md` 文件；仅支持 stdio MCP 服务器 |
| `openclaw` | `~/.openclaw/extensions/<plugin>/` | 入口点 TypeScript skill 文件；用于 MCP 服务器的 `openclaw-extension.json` |
| `windsurf` | `~/.codeium/windsurf/`（全局）或 `.windsurf/`（工作区） | 智能体变为 skill；命令变为扁平工作流；`mcp_config.json` 合并 |
| `qwen` | `~/.qwen/extensions/<plugin>/` | 智能体为 `.yaml` 文件；带占位符的环境变量提取为设置；嵌套命令使用冒号分隔符 |

所有提供程序目标均为实验性，可能会随格式演变而发生变化。

</details>

---

## 本地开发

### 从本地 checkout

用于活跃开发 —— 对插件源码的修改会立即生效。

**Claude Code** —— 添加一个 shell 别名，让你的本地副本与正常插件一起加载：

```bash
alias cce='claude --plugin-dir ~/code/compound-engineering-plugin/plugins/compound-engineering'
```

运行 `cce` 而不是 `claude` 来测试你的更改。你的生产环境安装不受影响。

**Codex 和其他目标** —— 针对你的 checkout 运行本地 CLI：

```bash
# 从仓库根目录
bun run src/index.ts install ./plugins/compound-engineering --to codex

# 其他目标使用相同的模式
bun run src/index.ts install ./plugins/compound-engineering --to opencode
```

### 从已推送的分支

用于测试他人的分支或你自己的分支（从 worktree），无需切换 checkout。使用 `--branch` 将分支克隆到确定性缓存目录。

> **未推送的本地分支**：如果分支仅存在于本地 worktree 中且尚未推送，请直接将 `--plugin-dir` 指向 worktree 路径（例如 `claude --plugin-dir /path/to/worktree/plugins/compound-engineering`）。

**Claude Code** —— 使用 `plugin-path` 获取缓存克隆路径：

```bash
# 从仓库根目录
bun run src/index.ts plugin-path compound-engineering --branch feat/new-agents
# 输出：
#   claude --plugin-dir ~/.cache/compound-engineering/branches/compound-engineering-feat~new-agents/plugins/compound-engineering
```

缓存路径是确定性的（同一分支始终映射到同一目录）。重新运行会将 checkout 更新到该分支的最新提交。

**Codex、OpenCode 和其他目标** —— 将 `--branch` 传递给 `install`：

```bash
# 从仓库根目录
bun run src/index.ts install compound-engineering --to codex --branch feat/new-agents

# 适用于任何目标
bun run src/index.ts install compound-engineering --to opencode --branch feat/new-agents

# 与 --also 组合以支持多个目标
bun run src/index.ts install compound-engineering --to codex --also opencode --branch feat/new-agents
```

这两个功能都使用 `COMPOUND_PLUGIN_GITHUB_SOURCE` 环境变量来解析仓库，默认为 `https://github.com/EveryInc/compound-engineering-plugin`。

### Shell 别名

添加到 `~/.zshrc` 或 `~/.bashrc`。所有别名都使用本地 CLI，因此不依赖 npm 发布。`plugin-path` 仅将路径输出到 stdout（进度输出到 stderr），因此可以与 `$()` 组合使用。

```bash
CE_REPO=~/code/compound-engineering-plugin

ce-cli() { bun run "$CE_REPO/src/index.ts" "$@"; }

# --- 本地 checkout（活跃开发） ---
alias cce='claude --plugin-dir $CE_REPO/plugins/compound-engineering'

codex-ce() {
  ce-cli install "$CE_REPO/plugins/compound-engineering" --to codex "$@"
}

# --- 已推送分支（测试 PR、worktree 工作流） ---
ccb() {
  claude --plugin-dir "$(ce-cli plugin-path compound-engineering --branch "$1")" "${@:2}"
}

codex-ceb() {
  ce-cli install compound-engineering --to codex --branch "$1" "${@:2}"
}
```

用法：

```bash
cce                              # 使用 Claude Code 加载本地 checkout
codex-ce                         # 将本地 checkout 安装到 Codex
ccb feat/new-agents              # 使用 Claude Code 测试已推送分支
ccb feat/new-agents --verbose    # 额外标志转发给 claude
codex-ceb feat/new-agents        # 将已推送分支安装到 Codex
```

---

## 同步个人配置

将你的个人 Claude Code 配置（`~/.claude/`）同步到其他 AI 编程工具。省略 `--target` 可自动同步到所有检测到的支持工具：

```bash
# 同步到所有检测到的工具（默认）
bunx @every-env/compound-plugin sync

# 将 skill 和 MCP 服务器同步到 OpenCode
bunx @every-env/compound-plugin sync --target opencode

# 同步到 Codex
bunx @every-env/compound-plugin sync --target codex

# 同步到 Pi
bunx @every-env/compound-plugin sync --target pi

# 同步到 Droid
bunx @every-env/compound-plugin sync --target droid

# 同步到 GitHub Copilot（skill + MCP 服务器）
bunx @every-env/compound-plugin sync --target copilot

# 同步到 Gemini（skill + MCP 服务器）
bunx @every-env/compound-plugin sync --target gemini

# 同步到 Windsurf
bunx @every-env/compound-plugin sync --target windsurf

# 同步到 Kiro
bunx @every-env/compound-plugin sync --target kiro

# 同步到 Qwen
bunx @every-env/compound-plugin sync --target qwen

# 同步到 OpenClaw（仅 skill；MCP 受验证限制）
bunx @every-env/compound-plugin sync --target openclaw

# 同步到所有检测到的工具
bunx @every-env/compound-plugin sync --target all
```

这会同步：
- `~/.claude/skills/` 中的个人 skill（以符号链接形式）
- `~/.claude/commands/` 中的个人斜杠命令（以提供程序原生 prompt、工作流或转换后的 skill 形式，在支持的平台上）
- `~/.claude/settings.json` 中的 MCP 服务器

Skill 以符号链接方式同步（而非复制），因此在 Claude Code 中的更改会立即反映。

支持的同步目标：
- `opencode`
- `codex`
- `pi`
- `droid`
- `copilot`
- `gemini`
- `windsurf`
- `kiro`
- `qwen`
- `openclaw`

注意：
- Codex 同步会保留非托管的 `config.toml` 内容，现在还包括远程 MCP 服务器。
- 命令同步复用了每个提供程序现有的 Claude 命令转换，因此某些目标会接收 prompt 或工作流，而其他目标会接收转换后的 skill。
- Copilot 同步将个人 skill 写入 `~/.copilot/skills/`，将 MCP 配置写入 `~/.copilot/mcp-config.json`。
- Gemini 同步将 MCP 配置写入 `~/.gemini/`，并避免镜像 Gemini 已从 `~/.agents/skills` 发现的 skill，从而防止重复 skill 警告。
- Droid、Windsurf、Kiro 和 Qwen 同步将 MCP 服务器合并到提供程序文档中指定的用户配置中。
- OpenClaw 目前仅同步 skill。个人命令同步被跳过，因为本仓库尚未有文档化的用户级 OpenClaw 命令表面；MCP 同步被跳过，因为当前官方 OpenClaw 文档没有清楚记录 MCP 服务器配置契约。
