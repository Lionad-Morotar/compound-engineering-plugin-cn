---
name: git-clean-gone-branches
description: 清理远程跟踪分支已不存在的本地分支。当用户说 "clean up branches"、"delete gone branches"、"prune local branches"、"clean gone" 或想要删除远程已不存在的陈旧本地分支时使用。同时会处理删除这些分支关联的 worktree。
---

# 清理已消失的远程分支

删除远程跟踪分支已被删除的本地分支，包括其关联的 worktree。

## 工作流

### 步骤 1：发现已消失的远程分支

运行发现脚本以获取最新远程状态并识别已消失的远程分支：

```bash
bash scripts/clean-gone
```

[scripts/clean-gone](./scripts/clean-gone)

脚本首先运行 `git fetch --prune`，然后解析 `git branch -vv` 中标记为 `: gone]` 的分支。

如果脚本输出 `__NONE__`，报告未找到陈旧分支并停止。

### 步骤 2：展示分支并请求确认

向用户展示将被删除的分支列表。格式化为简单列表：

```
以下本地分支已从远程删除：

  - feature/old-thing
  - bugfix/resolved-issue
  - experiment/abandoned

全部删除？（y/n）
```

使用平台的提问工具等待用户回答（例如 Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）。如果没有可用的提问工具，展示列表并等待用户回复后再继续。

这是对整个列表的是/否决策 —— 不要提供多选或逐分支选择。

### 步骤 3：删除已确认的分支

如果用户确认，删除每个分支。对每个分支执行以下操作：

1. 检查它是否有关联的 worktree（`git worktree list | grep "\\[$branch\\]"`）
2. 如果 worktree 存在且不是主仓库根目录，先移除它：`git worktree remove --force "$worktree_path"`
3. 删除分支：`git branch -D "$branch"`

实时报告结果：

```
已移除 worktree：.worktrees/feature/old-thing
已删除分支：feature/old-thing
已删除分支：bugfix/resolved-issue
已删除分支：experiment/abandoned

已清理 3 个分支。
```

如果用户拒绝，确认并停止，不删除任何内容。
