---
title: "基于分支的 Claude Code 插件安装与测试"
date: 2026-03-26
problem_type: developer_experience
category: developer-experience
component: development_workflow
root_cause: missing_workflow_step
resolution_type: workflow_improvement
severity: medium
tags:
  - cli
  - plugin-install
  - branch-testing
  - developer-experience
  - git-clone
  - plugin-path
symptoms:
  - "无法从特定 git 分支安装或测试 Claude Code 插件"
  - "install 命令总是从 GitHub 克隆默认分支"
  - "claude --plugin-dir 只接受本地文件系统路径，不支持分支"
  - "开发者必须手动切换分支才能测试他人的插件变更"
root_cause_detail: "CLI 缺乏在安装或测试插件时定位特定 git 分支的机制。Claude Code 的 --plugin-dir 标志只接受本地路径，且 install 命令没有 --branch 选项。"
solution_summary: "新增了一个 plugin-path 子命令，将特定分支克隆到确定性缓存路径（~/.cache/compound-engineering/branches/）并输出该路径，供 claude --plugin-dir 使用。同时为非 Claude 目标平台的 install 命令添加了 --branch 标志。"
key_insight: "基于 worktree 的开发意味着多个分支同时处于活跃状态，而仓库根目录的 checkout 无法作为可靠的插件来源。基于经过清理的分支名称构建的确定性缓存路径，使得分支级别的插件测试无需干扰任何 checkout，且通过 git fetch + reset --hard 实现重复运行时的原地更新。"
files_changed:
  - src/commands/plugin-path.ts
  - src/commands/install.ts
  - src/index.ts
  - tests/plugin-path.test.ts
  - tests/cli.test.ts
verification_steps:
  - "运行 bun test 以确认所有测试通过，包括 5 个新的 plugin-path 测试和 1 个新的 CLI 测试"
  - "测试 plugin-path 子命令能否为给定分支输出正确的确定性缓存路径"
  - "测试 install --branch 标志是否能从指定分支克隆非 Claude 目标平台"
  - "验证对同一分支重复运行 plugin-path 时，是否通过 fetch+reset 更新而非重新克隆"
related_docs:
  - docs/solutions/adding-converter-target-providers.md
  - docs/solutions/plugin-versioning-requirements.md
---

## 问题

compound-engineering 插件 CLI 的 `install` 命令总是从 GitHub 克隆默认分支，而 Claude Code 的 `--plugin-dir` 标志只接受本地文件系统路径。开发者若想从特定 git 分支测试插件，就必须在本地仓库手动切换到该分支，从而干扰当前工作树。

这在基于 worktree 的工作流中尤其痛苦，因为 `./plugins/compound-engineering` 始终指向主 checkout 所在的分支。以下是两个具体场景：

- **跨仓库**：你正在另一个项目中工作，希望使用某个 CE 分支作为插件。没有此功能的话，你就必须切换 CE 仓库的 checkout —— 而那里很可能还有进行中的其他工作。
- **同仓库**：你正在 CE 本身上工作 —— 主 checkout 在 `feat/feature-2`，worktree 在 `feat/feature-1`。你希望在继续开发 feature-2 的同时测试 feature-1 的插件。主 checkout 无法同时满足这两个需求。

注意：`--branch` 标志仅适用于已推送的分支（即在远程上可用的分支）。对于未推送的本地 worktree 分支，开发者可以直接将 `--plugin-dir` 指向 worktree 路径（例如 `claude --plugin-dir /path/to/worktree/plugins/compound-engineering`）。

---

## 症状

- 运行 `bunx compound-engineering install <plugin>` 总是获取默认分支，无论正在 review 的变更位于哪个分支。
- `claude --plugin-dir` 需要本地路径，因此无法在不手动执行 `git clone` 或 `git checkout` 的情况下指向远程分支。
- 开发者测试 PR 分支时，必须先 stash 或提交本地工作、切换分支、测试、再切换回来 —— 这是一个干扰性强且容易出错的工作流。
- 在基于 worktree 的工作流中，仓库根目录的 `./plugins/compound-engineering` 始终指向主 checkout 的分支，而非正在开发的 worktree 分支。同时处理多个分支的开发者没有一种符合人体工程学的方式来从特定 worktree 的分支进行安装。
- 不存在可用于为自动化测试生成分支专属插件目录的脚本路径。

---

## 尝试过但无效的方案

- **使用 `/tmp/` 存放克隆的分支** 被拒绝，因为临时目录在重启后会被清空，导致每次会话都必须完整重新克隆，且无法利用快速更新路径。
- **随机临时目录名称**（例如 `mktemp -d`）被拒绝，因为它们会导致目录激增，并且无法通过重复运行同一命令实现原地更新。
- **扩展 `claude --plugin-dir` 本身** 不可行 —— 该标志由 Claude Code 拥有，且仅接受本地文件系统路径；解决方案必须位于插件 CLI 层。
- **为打包后的插件创建符号链接** 没有帮助，因为打包副本始终锁定到已安装的 CLI 版本，而非任意远程分支。
- **简单的分支名称清理**（`replace(/[^a-zA-Z0-9._-]/g, "-")`）会将不同分支折叠到同一缓存路径（例如 `feat/foo-bar` 和 `feat-foo/bar` 都变成 `feat-foo-bar`）。随后尝试了转义再替换方案（`~` → `~~`，`/` → `~`），但仍然不是单射 —— `feat~~foo` 和 `feat~//foo` 都产生 `feat~~~~foo`。正确的洞见是：`~` 在 git 分支名称中是非法的（`git-check-ref-format` 将其保留给 reflog 表示法），因此简单的 `/` → `~` 替换无需任何转义步骤就是单射的。

---

## 解决方案

添加了两个互补的功能：

### 1. 新的 `plugin-path` 命令（用于 Claude Code）

将分支克隆到确定性缓存目录，并打印路径以供 `claude --plugin-dir` 使用。

```bash
bun run src/index.ts plugin-path compound-engineering --branch feat/new-agents
# 输出: claude --plugin-dir ~/.cache/compound-engineering/branches/compound-engineering-feat~new-agents/plugins/compound-engineering
```

`src/commands/plugin-path.ts` 中的关键实现细节：

- 缓存路径：`~/.cache/compound-engineering/branches/<plugin>-<sanitized-branch>/`
- 分支名称清理：`/` → `~`，然后去除剩余的非 `[a-zA-Z0-9._~-]` 字符。这是单射的，因为 `~` 在 git 分支名称中是非法的（`git-check-ref-format` 将其保留给 reflog 表示法），因此没有有效的分支输入会包含 `~`，映射是 1:1 的。
- 首次运行：`git clone --depth 1 --branch <name> <source> <dest>`
- 重复运行：`git fetch origin <branch>` + `git reset --hard origin/<branch>`

### 2. `install` 命令上的 `--branch` 标志（用于 Codex、OpenCode 等）

将分支名称贯穿整个解析链，使 `install` 从指定分支而非默认分支进行克隆。

```bash
bun run src/index.ts install compound-engineering --to codex --branch feat/new-agents
```

`src/commands/install.ts` 中的变更：

- 提供 `--branch` 时，跳过捆绑插件查找（用户明确要求远程版本）
- 通过 `resolvePluginPath` -> `resolveGitHubPluginPath` -> `cloneGitHubRepo` 传递
- `cloneGitHubRepo` 有条件地将 `--branch <name>` 添加到 `git clone --depth 1`

### 两者之间的关键区别

`plugin-path` 将 checkout 缓存在 `~/.cache/` 中，以便跨会话复用。`install --branch` 使用一个临时的临时目录，在安装完成后即被清理 —— 它只需要足够长的时间来读取和转换插件。

---

## 为什么有效

根本问题是一个缺失的间接层：CLI 假设 "install" 总是意味着 "使用默认分支"，而 Claude Code 假设 "插件目录" 总是意味着 "一个已经本地存在的路径"。该解决方案通过以下方式弥合了这一差距：

- **确定性缓存路径** 意味着同一分支始终映射到同一目录。不会激增，也不会产生歧义。
- **重复运行时执行 fetch + hard reset** 使缓存的 checkout 保持最新，无需完整重新克隆，从而实现快速迭代。
- **`~/.cache/`** 遵循 XDG 规范，在重启后仍然保留，并且用户和工具都理解它是一个可安全删除的缓存层。
- **`COMPOUND_PLUGIN_GITHUB_SOURCE` 环境变量** 对两个功能都有效，允许测试使用本地 git 仓库，避免了对网络的依赖。

---

## 预防措施

- **测试覆盖**：`tests/plugin-path.test.ts`（6 个测试：克隆到缓存、斜杠清理、重复运行时更新、斜杠位置碰撞抵抗、不存在的分支报错、不存在的插件报错）和 `tests/cli.test.ts`（1 个测试：install --branch 克隆特定分支）。所有测试都通过 `COMPOUND_PLUGIN_GITHUB_SOURCE` 使用本地 git 仓库。
- **缓存目录约定**：任何未来需要临时或半持久克隆的功能，都应使用 `~/.cache/compound-engineering/<purpose>/` 并搭配经过清理的确定性子目录名称。避免对需要在重启后保留的内容使用 `/tmp/`。
- **分支名称清理**：在将分支名称用于文件系统路径之前，始终对其进行清理。使用 `~` 作为斜杠替换是单射的，因为 `~` 在 git 分支名称中是非法的（`git-check-ref-format`）。简单的 `replace(/[^a-zA-Z0-9._-]/g, "-")` 是不够的，因为它会将 `feat/foo-bar` 和 `feat-foo/bar` 折叠到同一路径。
- **解析链传递**：在为 CLI 添加新的解析策略时，通过完整的 `resolvePluginPath -> resolveGitHubPluginPath -> cloneGitHubRepo` 链传递可选参数，而不是在顶层分支。这可以保持解析逻辑的可组合性。
