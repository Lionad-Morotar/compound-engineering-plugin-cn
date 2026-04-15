---
name: git-worktree
description: 本 skill 管理 Git worktree，用于隔离的并行开发。它处理创建、列出、切换和清理 worktree，提供简单的交互式界面，遵循 KISS 原则。
---

# Git Worktree 管理器

本 skill 为管理工作流中的 Git worktree 提供统一接口。无论你是需要隔离审查 PR 还是并行开发功能，本 skill 都能处理所有复杂性。

## 本 skill 的功能

- 从 main 分支**创建 worktree**并赋予清晰的分支名
- **列出 worktree**及其当前状态
- **在 worktree 之间切换**以进行并行工作
- 自动**清理已完成的 worktree**
- 每一步都有**交互式确认**
- 自动管理 worktree 目录的**.gitignore**
- 自动从主仓库向新 worktree**复制 .env 文件**
- 对 mise 和 direnv 配置进行**自动开发工具信任**，并带有审查安全护栏

## 关键：始终使用管理脚本

**永远不要直接调用 `git worktree add`。** 始终使用 `worktree-manager.sh` 脚本。

该脚本处理了原始 git 命令无法完成的关键设置：
1. 从主仓库复制 `.env`、`.env.local`、`.env.test` 等文件
2. 以分支感知的安全规则信任开发工具配置：
   - mise：仅在与受信任的基线分支相比未发生变化时自动信任
   - direnv：仅对受信任的基分支自动允许；审查 worktree 保持手动
3. 确保 `.worktrees` 在 `.gitignore` 中
4. 创建一致的目录结构

```bash
# ✅ 正确 - 始终使用脚本
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh create feature-name

# ❌ 错误 - 永远不要直接这样做
git worktree add .worktrees/feature-name -b feature-name main
```

## 何时使用本 skill

在以下场景中使用本 skill：

1. **代码审查 (`/ce:review`)**：如果**不在**目标分支（PR 分支或请求的分支）上，提供 worktree 用于隔离审查
2. **功能开发 (`/ce:work`)**：始终询问用户想要并行 worktree 还是直接在当前分支上工作
3. **并行开发**：同时处理多个功能时
4. **清理**：完成 worktree 中的工作后

## 如何使用

### 在 Claude Code 工作流中

本 skill 会从 `/ce:review` 和 `/ce:work` 命令中自动调用：

```
# 审查时：如果不在 PR 分支上，则提供 worktree
# 工作时：始终询问 - 新分支还是 worktree？
```

### 手动使用

你也可以直接从 bash 调用本 skill：

```bash
# 创建新 worktree（自动复制 .env 文件）
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh create feature-login

# 列出所有 worktree
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh list

# 切换到某个 worktree
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh switch feature-login

# 向现有 worktree 复制 .env 文件（如果之前未复制）
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh copy-env feature-login

# 清理已完成的 worktree
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh cleanup
```

## 命令

### `create <branch-name> [from-branch]`

使用给定的分支名创建新 worktree。

**选项：**
- `branch-name`（必需）：新分支和 worktree 的名称
- `from-branch`（可选）：创建所基于的分支（默认为 `main`）

**示例：**
```bash
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh create feature-login
```

**执行过程：**
1. 检查 worktree 是否已存在
2. 从远程更新基分支
3. 创建新 worktree 和分支
4. **从主仓库复制所有 .env 文件**（.env、.env.local、.env.test 等）
5. **以分支感知的安全规则信任开发工具配置**：
   - 受信任的基分支（`main`、`develop`、`dev`、`trunk`、`staging`、`release/*`）与自身比较
   - 其他分支与默认分支比较
   - 非受信任基分支跳过 direnv 自动允许，因为 `.envrc` 可能引用未检查的文件
6. 显示用于 cd 进入 worktree 的路径

### `list` 或 `ls`

列出所有可用的 worktree 及其分支和当前状态。

**示例：**
```bash
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh list
```

**输出显示：**
- Worktree 名称
- 分支名称
- 当前所在（标记为 ✓）
- 主仓库状态

### `switch <name>` 或 `go <name>`

切换到现有 worktree 并 cd 进入。

**示例：**
```bash
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh switch feature-login
```

**可选：**
- 如果未提供名称，列出可用 worktree 并提示选择

### `cleanup` 或 `clean`

交互式清理不活跃的 worktree，并进行确认。

**示例：**
```bash
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh cleanup
```

**执行过程：**
1. 列出所有不活跃的 worktree
2. 请求确认
3. 移除选中的 worktree
4. 清理空目录

## 工作流示例

### 使用 Worktree 进行代码审查

```bash
# Claude Code 识别到你不在 PR 分支上
# 提供选项："Use worktree for isolated review? (y/n)"

# 你回答：yes
# 脚本运行（自动复制 .env 文件）：
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh create pr-123-feature-name

# 你现在处于隔离的审查 worktree 中，拥有所有环境变量
cd .worktrees/pr-123-feature-name

# 审查结束后，返回主仓库：
cd ../..
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh cleanup
```

### 并行功能开发

```bash
# 第一个功能（复制 .env 文件）：
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh create feature-login

# 稍后，启动第二个功能（同样复制 .env 文件）：
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh create feature-notifications

# 列出已有的 worktree：
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh list

# 按需切换：
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh switch feature-login

# 完成后返回主仓库并清理：
cd .
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh cleanup
```

## 关键设计原则

### KISS (Keep It Simple, Stupid)

- **一个管理脚本**处理所有 worktree 操作
- **简单命令**配合合理的默认值
- **交互式提示**防止意外操作
- **清晰命名**直接使用分支名

### 固执己见的默认值

- Worktree 始终从 **main** 创建（除非另有指定）
- Worktree 存储在 **.worktrees/** 目录中
- 分支名即 worktree 名
- 自动管理 **.gitignore**

### 安全第一

- 创建 worktree 前**确认**
- 清理前**确认**以防止意外移除
- **不会移除当前 worktree**
- 问题发生时提供**清晰的错误消息**

## 与工作流集成

### `/ce:review`

不是始终创建 worktree：

```
1. 检查当前分支
2. 如果已经在目标分支（PR 分支或请求的分支）上 → 留在原地，不需要 worktree
3. 如果与审查目标不在同一分支 → 提供 worktree：
   "Use worktree for isolated review? (y/n)"
   - yes → 调用 git-worktree skill
   - no → 在当前分支上继续处理 PR diff
```

### `/ce:work`

始终提供选择：

```
1. 询问："How do you want to work?
   1. New branch on current worktree (live work)
   2. Worktree (parallel work)"

2. 如果选择 1 → 正常创建新分支
3. 如果选择 2 → 调用 git-worktree skill 从 main 创建
```

## 故障排除

### "Worktree already exists"

如果看到此消息，脚本会询问你是否要切换到该 worktree。

### "Cannot remove worktree: it is the current worktree"

先切换出该 worktree（到主仓库），然后再清理：

```bash
cd $(git rev-parse --show-toplevel)
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh cleanup
```

### 在 worktree 中迷路了？

查看当前位置：

```bash
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh list
```

### Worktree 中缺少 .env 文件？

如果 worktree 是在没有复制 .env 文件的情况下创建的（例如通过原始 `git worktree add`），请复制它们：

```bash
bash ${CLAUDE_PLUGIN_ROOT}/skills/git-worktree/scripts/worktree-manager.sh copy-env feature-name
```

返回主仓库：

```bash
cd $(git rev-parse --show-toplevel)
```

## 技术细节

### 目录结构

```
.worktrees/
├── feature-login/          # Worktree 1
│   ├── .git
│   ├── app/
│   └── ...
├── feature-notifications/  # Worktree 2
│   ├── .git
│   ├── app/
│   └── ...
└── ...

.gitignore (updated to include .worktrees)
```

### 工作原理

- 使用 `git worktree add` 创建隔离环境
- 每个 worktree 有自己的分支
- 一个 worktree 中的变更不会影响其他 worktree
- 与主仓库共享 git 历史
- 可以从任意 worktree 推送

### 性能

- Worktree 是轻量级的（仅文件系统链接）
- 无仓库重复
- 共享 git 对象以提高效率
- 比克隆或 stash/switch 快得多
