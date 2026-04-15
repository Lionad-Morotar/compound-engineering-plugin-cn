---
name: git-commit
description: 创建一条清晰、传达价值的 git 提交消息。当用户说 "commit"、"commit this"、"save my changes"、"create a commit" 或希望提交已暂存或未暂存的工作时使用。生成的提交消息结构良好，在仓库存在约定时遵循约定，否则默认使用 conventional commit 格式。
---

# Git Commit

从当前工作区变更创建一条精心编写的 git 提交。

## 上下文

**如果你不是 Claude Code**，请跳到下方的"上下文回退"部分，运行其中的命令来收集上下文。

**如果你是 Claude Code**，下面五个带标签的区块（Git 状态、工作区 diff、当前分支、最近提交、远程默认分支）包含预填充的数据。在本 skill 中直接使用它们——不要重新运行这些命令。

**Git 状态：**
!`git status`

**工作区 diff：**
!`git diff HEAD`

**当前分支：**
!`git branch --show-current`

**最近提交：**
!`git log --oneline -10`

**远程默认分支：**
!`git rev-parse --abbrev-ref origin/HEAD 2>/dev/null || echo '__DEFAULT_BRANCH_UNRESOLVED__'`

### 上下文回退

**如果你是 Claude Code，跳过本节——上面的数据已经可用。**

运行以下单一命令收集所有上下文：

```bash
printf '=== STATUS ===\n'; git status; printf '\n=== DIFF ===\n'; git diff HEAD; printf '\n=== BRANCH ===\n'; git branch --show-current; printf '\n=== LOG ===\n'; git log --oneline -10; printf '\n=== DEFAULT_BRANCH ===\n'; git rev-parse --abbrev-ref origin/HEAD 2>/dev/null || echo '__DEFAULT_BRANCH_UNRESOLVED__'
```

---

## 工作流

### Step 1：收集上下文

使用上面的上下文（git 状态、工作区 diff、当前分支、最近提交、远程默认分支）。本步骤所需的所有数据都已可用——不要重新运行这些命令。

远程默认分支的值类似于 `origin/main`。去掉 `origin/` 前缀以获取分支名。如果返回 `__DEFAULT_BRANCH_UNRESOLVED__` 或裸 `HEAD`，尝试：

```bash
gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name'
```

如果两者都失败，回退到 `main`。

如果上面的 git 状态显示工作区干净（无暂存、修改或未跟踪文件），报告没有可提交的内容并停止。

如果上面的当前分支为空，则仓库处于 detached HEAD 状态。说明如果用户希望将工作附加到分支上，则需要先创建分支。询问是否立即创建功能分支。使用平台的阻塞式提问工具（Claude Code 中为 `AskUserQuestion`，Codex 中为 `request_user_input`，Gemini 中为 `ask_user`）。如果没有提问工具，展示选项并等待用户回复后再继续。

- 如果用户选择创建分支，根据变更内容推导名称，使用 `git checkout -b <branch-name>` 创建，然后再次运行 `git branch --show-current` 并将结果作为后续工作流中的当前分支名。
- 如果用户拒绝，继续在 detached HEAD 状态下提交。

### Step 2：确定提交消息约定

遵循以下优先级：

1. **上下文中已有的仓库约定**——如果项目指令（AGENTS.md、CLAUDE.md 或类似文件）已加载并指定了提交消息约定，请遵循它们。不要重新读取这些文件；它们在会话开始时已加载。
2. **最近提交历史**——如果没有明确的文档化约定，检查 Step 1 中的最近 10 次提交。如果出现清晰模式（例如 conventional commits、ticket 前缀、emoji 前缀），请匹配该模式。
3. **默认：conventional commits**——如果两个来源都没有提供模式，请使用 conventional commit 格式：`type(scope): description`，其中 type 为 `feat`、`fix`、`docs`、`refactor`、`test`、`chore`、`perf`、`ci`、`style`、`build` 之一。

### Step 3：考虑逻辑提交

在将所有内容一起暂存之前，扫描变更文件以发现自然可区分的关注点。如果修改的文件明显分组为独立的逻辑变更（例如一个目录中的重构和另一个目录中的新功能，或测试文件与源文件属于不同变更），为每组创建独立提交。

保持轻量：
- 仅在**文件级别**分组——不要使用 `git add -p` 或尝试拆分文件内的 hunk。
- 如果分离很明显（不同功能、无关修复），则拆分。如果不明确，一个提交即可。
- 两到三个逻辑提交是最佳点。不要过度切分为许多微小提交。

### Step 4：暂存与提交

如果上面的当前分支是 `main`、`master` 或 Step 1 中解析出的默认分支，警告用户并询问是继续在此提交还是先创建功能分支。使用平台的阻塞式提问工具（Claude Code 中为 `AskUserQuestion`，Codex 中为 `request_user_input`，Gemini 中为 `ask_user`）。如果没有提问工具，展示选项并等待用户回复后再继续。如果用户选择创建分支，根据变更内容推导名称，使用 `git checkout -b <branch-name>` 创建，然后继续。

撰写提交消息：
- **主题行**：简洁、祈使语气、聚焦*为什么*而非*什么*。遵循 Step 2 确定的约定。
- **正文**（需要时）：对于非平凡变更，在主题行后空一行添加正文。解释动机、权衡或未来读者需要了解的任何内容。对于显而易见的单一用途变更，省略正文。

对每个提交组，在单次调用中暂存并提交。优先按名称暂存特定文件，而不是使用 `git add -A` 或 `git add .`，以避免意外包含敏感文件（.env、凭据）或无关变更。使用 heredoc 保留格式：

```bash
git add file1 file2 file3 && git commit -m "$(cat <<'EOF'
type(scope): subject line here

Optional body explaining why this change was made,
not just what changed.
EOF
)"
```

### Step 5：确认

提交后运行 `git status` 验证成功。报告提交哈希和主题行。
