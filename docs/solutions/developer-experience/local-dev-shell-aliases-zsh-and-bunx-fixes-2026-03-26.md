---
title: "zsh 分词、npm 依赖缺失以及缺少 Codex 别名导致的本地开发 shell 别名失效"
date: 2026-03-26
category: developer-experience
module: developer-tooling
problem_type: developer_experience
component: tooling
symptoms:
  - "codex-ce 别名从已发布的 npm 安装，而非本地 checkout"
  - "ccb 在 zsh 中报错 'no such file or directory: bun run /Users/.../src/index.ts'"
  - "bunx plugin-path 失败，因为 npm 发布中断（已发布 2.42.0，需要 2.54.1）"
  - "README 将本地开发拆分为两个不相关的章节，导致设置不清晰"
  - "不存在用于 Codex 本地开发的 shell 别名"
root_cause: incomplete_setup
resolution_type: documentation_update
severity: medium
related_components:
  - documentation
tags:
  - shell-aliases
  - local-development
  - zsh
  - codex
  - cli
  - readme
  - bunx
---

# zsh 分词、npm 依赖缺失以及缺少 Codex 别名导致的本地开发 shell 别名失效

## 问题

本地插件开发的 shell 别名在多个方面失效：Codex 别名从远程 npm 包安装而非本地 checkout，一个字符串变量形式的 CLI 包装器在 zsh 中崩溃，且 README 将本地开发说明分散在两个不相关的章节中。

## 症状

- `codex-ce` 运行的是 `bunx @every-env/compound-plugin install compound-engineering --to codex`（远程 npm），而非本地 CLI，因此本地变更从未被测试
- `ccb feat/fix-issue-389` 报错：`no such file or directory: bun run /Users/tmchow/code/compound-engineering-plugin/src/index.ts`，因为 zsh 将 `$CE_CLI` 字符串变量视为单个命令名
- `bunx @every-env/compound-plugin plugin-path` 报错 `Unknown command plugin-path`，因为 npm 发布中断（最新已发布：2.42.0，但 `plugin-path` 是在 2.54.1 中添加的）
- README 中 "Installing from a Branch" 和 "Local Development" 是两个独立章节，但两者都属于本地开发场景
- 尽管原始命令已在文档中说明，但不存在用于 Codex 本地开发的 shell 别名

## 尝试过但无效的方案

- **字符串变量作为 CLI 路径**：`CE_CLI="bun run $CE_REPO/src/index.ts"`，然后 `$CE_CLI args` —— zsh 不会像 bash 那样对未加引号的变量扩展进行分词。整个字符串被视为单个命令名，导致 "no such file or directory"。
- **对所有别名使用 `bunx`**：依赖于最新版本已发布到 npm。当发布中断或滞后时，任何新的 CLI 功能（例如 `plugin-path`）都无法通过 `bunx` 使用。
- **对需要位置参数的函数使用 `alias`**：shell 别名无法单独消费 `$1` 和剩余参数。只有函数才能路由位置参数。

## 解决方案

将 README 重构为单一的 "Local Development" 章节，包含三个子章节，并修复所有别名以通过函数包装器使用本地 CLI：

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

关键设计决策：

- **`ce-cli()` 函数** 替代字符串变量 —— 函数在 bash 和 zsh 中都能正确分词
- **`cce` 使用 `alias`** 有效，因为尾部参数会被 shell 自动追加（无需路由位置参数）
- **`ccb`/`codex-ceb` 使用函数**，因为它们需要将 `$1` 路由到 `--branch`，并将 `${@:2}` 单独转发
- **简短名称**：`cce`/`ccb`（3 个字符）用于 Claude Code（最常见），`codex-ce`/`codex-ceb` 用于较少见的目标平台
- **所有别名都使用本地 CLI**，因此不依赖 npm 发布

README 从以下结构：
- "Installing from a Branch"（独立章节）
- "Local Development"（独立章节）

重构为：
- "Local Development" > "From your local checkout"
- "Local Development" > "From a pushed branch"
- "Local Development" > "Shell aliases"

## 为什么有效

1. **函数包装器避免 zsh 分词问题**：`ce-cli arg1 arg2` 在 bash 和 zsh 中都会以独立参数的形式调用 `bun run "/path/to/index.ts" arg1 arg2`。字符串变量仅在 bash 中有效，因为 bash 默认会进行分词。
2. **本地 CLI 消除了 npm 依赖**：`bun run src/index.ts` 使用本地 checkout 中的代码，因此新命令无需等待发布周期即可立即生效。
3. **按意图而非机制分组**："Local Development" 是用户关心的。来源是本地 checkout 还是已推送分支只是子细节，而非独立概念。

## 预防措施

- **对于 shell 别名中的多词命令，始终使用函数包装器** —— zsh（自 Catalina 以来 macOS 的默认 shell）和 bash 对变量分词的处理方式不同。函数在两者中都能正确工作。
- **本地开发工具默认使用本地 CLI** —— npm 发布的延迟或中断不应阻塞本地开发工作流。仅在面向消费者的安装说明中保留 `bunx`。
- **按用户意图组织文档** —— 按用户想要做的事情（例如 "local development"）组织，而不是按实现机制（例如 "branch installs" vs "local checkout"）。
- **在记录之前先在 zsh 中测试 shell 别名** —— 许多开发者使用 zsh；在将简单别名和函数包装器添加到 README 之前，先在 zsh 中测试它们。

## 相关问题

- [PR #395](https://github.com/EveryInc/compound-engineering-plugin/pull/395)：添加了 `plugin-path` 命令和初始 shell 别名示例，而本文档修复了这些别名
- [branch-based-plugin-install-and-testing-2026-03-26.md](../developer-experience/branch-based-plugin-install-and-testing-2026-03-26.md)：引入基于分支的工作流的前置文档；本文档记录的别名是修正后的版本
