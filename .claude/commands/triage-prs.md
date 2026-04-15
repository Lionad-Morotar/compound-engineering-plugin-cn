---
name: triage-prs
description: 使用并行智能体对所有打开的 PR 进行分类、打标签、分组，并逐一审查
argument-hint: "[可选: 仓库 owner/name 或 GitHub PRs URL]"
disable-model-invocation: true
allowed-tools: Bash(gh *), Bash(git log *)
---

# 分类打开的 Pull Request

使用并行审查智能体对仓库中所有打开的 PR 进行审查、打标签并采取行动。生成分类报告、应用标签、与 issue 交叉引用，并逐个 walkthrough 每个 PR 以决定合并或评论。

## 第 0 步：检测仓库

检测仓库上下文：
- 当前仓库: !`gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || echo "no repo detected"`
- 当前分支: !`git branch --show-current 2>/dev/null`

如果 `$ARGUMENTS` 包含 GitHub URL 或 `owner/repo`，则使用该值。如果存在歧义，请与用户确认仓库。

## 第 1 步：并行收集上下文

并行运行以下命令：

1. **列出所有打开的 PR：**
   ```bash
   gh pr list --repo OWNER/REPO --state open --limit 50
   ```

2. **列出所有打开的 issue：**
   ```bash
   gh issue list --repo OWNER/REPO --state open --limit 50
   ```

3. **列出已有标签：**
   ```bash
   gh label list --repo OWNER/REPO --limit 50
   ```

4. **检查最近的合并**（以检测重复/被取代的 PR）：
   ```bash
   git log --oneline -20 main
   ```

## 第 2 步：按主题批量分组

根据明显类型将 PR 分成 4-6 个审查批次：

- **Bug 修复** - 标题包含 `fix`、`bug`、错误描述
- **功能特性** - 标题包含 `feat`、`add`、新功能
- **文档** - 标题包含 `docs`、`readme`、术语
- **配置/设置** - 标题包含 `config`、`setup`、`install`
- **陈旧/老旧** - 超过 30 天的 PR

## 第 3 步：并行审查（智能体团队）

每个批次使用 Task 工具派生一个审查智能体。每个智能体应：

对其批次中的每个 PR：
1. 运行 `gh pr view --repo OWNER/REPO <number> --json title,body,files,additions,deletions,author,createdAt`
2. 运行 `gh pr diff --repo OWNER/REPO <number>`（大 diff 可管道到 `head -200`）
3. 判断：
   - **描述：** 1-2 句话的变更摘要
   - **标签：** 哪个已有仓库标签最合适
   - **行动：** 合并 / 请求修改 / 关闭 / 需要讨论
   - **相关 PR：** 本批次或其他批次中触及相同文件或功能的 PR
   - **质量备注：** 代码质量、测试覆盖、陈旧度问题

指示每个智能体：
- 标记触及相同文件的 PR（潜在合并冲突）
- 标记重复最近合并工作的 PR
- 标记属于同一组但以不同方式解决问题的 PR
- 以 markdown 表格报告结果
- 完成后通过消息发送结果

## 第 4 步：交叉引用 Issue

所有智能体报告完毕后，将 issue 与 PR 匹配：

- 检查是否有 PR 标题/正文提到 `Fixes #X` 或 `Closes #X`
- 检查是否有 issue 标题与 PR 主题匹配
- 查找重复 issue（同一 bug 被报告两次）

构建映射表：
```
| Issue | PR  | Relationship      |
|-------|-----|-------------------|
| #158  | #159| PR fixes issue    |
```

## 第 5 步：识别主题

将所有 issue 分组为 3-6 个主题：
- 统计每个主题的 issue 数量
- 记录哪些主题已有 PR 处理，哪些没有
- 标记有竞争/重叠 PR 的主题

## 第 6 步：汇编分类报告

呈现一份统一报告，包含：

1. **汇总统计：** X 个打开 PR，Y 个打开 issue，Z 个主题
2. **PR 分组**及推荐行动：
   - 组名及相关 PR
   - 每个 PR：编号、标题、作者、描述、标签、行动
3. **Issue 到 PR 的映射**
4. **跨 issue 的主题**
5. **建议清理项：** 垃圾 issue、重复项、陈旧项

## 第 7 步：应用标签

报告呈现后，询问用户：

> "是否将这些标签应用到 GitHub 上所有 PR？"

如果同意，对每个 PR 运行 `gh pr edit --repo OWNER/REPO <number> --add-label "<label>"`。

## 第 8 步：逐一审查

使用 **AskUserQuestion** 询问：

> "是否逐个 walkthrough PR 以决定合并/评论？"

然后按优先级顺序处理每个 PR（先 bug 修复，再文档，再功能，最后陈旧）：

### 展示 PR：

```
### PR #<number> - <title>
Author: <author> | Files: <count> | +<additions>/-<deletions> | <age>
Label: <label>

<1-2 sentence description>

Fixes: <linked issues if any>
Related: <related PRs if any>
```

展示 diff（如较大则裁剪为关键变更）。

### 请求决策：

使用 **AskUserQuestion**：
- **Merge** - 立即合并此 PR
- **Comment & skip** - 留下评论说明不合并的原因，保持打开
- **Close** - 关闭并附评论
- **Skip** - 不采取行动，进入下一个

### 执行决策：

- **Merge：** `gh pr merge --repo OWNER/REPO <number> --squash`
  - 如果 PR 修复了 issue，也关闭该 issue
- **Comment & skip：** `gh pr comment --repo OWNER/REPO <number> --body "<comment>"`
  - 询问用户要说什么，或生成一条具体且礼貌的评论
- **Close：** `gh pr close --repo OWNER/REPO <number> --comment "<reason>"`
- **Skip：** 继续下一个

## 第 9 步：合并后清理

所有 PR 审查完毕后：

1. **关闭已被合并 PR 修复的 issue**
2. **关闭垃圾/离题 issue**（先与用户确认）
3. **行动摘要：**
   ```
   ## 分类完成

   已合并: X 个 PR
   已评论: Y 个 PR
   已关闭: Z 个 PR
   已跳过: W 个 PR

   已关闭 issue: A
   已应用标签: B
   ```

## 第 10 步：分类后选项

使用 **AskUserQuestion**：

1. **运行 `/release-docs`** - 如果组件有变更，更新文档站点
2. **运行 `/changelog`** - 为已合并的 PR 生成变更日志
3. **提交任何本地变更** - 如果需要版本 bump
4. **完成** - 结束

## 重要说明

- **未经用户批准，请勿合并任何 PR**
- **请勿进行 force push 或破坏性操作**
- 对拒绝的 PR 的评论应礼貌且具有建设性
- 当 PR 彼此冲突时，记录此情况并建议合并顺序
- 当多个 PR 以不同方式解决同一问题时，标记出来供用户选择
- 审查智能体使用 Haiku 模型以节省成本（它们只进行只读分析）
