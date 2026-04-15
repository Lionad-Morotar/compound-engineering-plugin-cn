---
name: git-commit-push-pr
description: 提交、推送并创建 PR，附带自适应的、价值优先的描述。当用户说 "commit and PR"、"push and open a PR"、"ship this"、"create a PR"、"open a pull request"、"commit push PR" 或希望从工作变更一步到已打开的 pull request 时使用。也用于用户说 "update the PR description"、"refresh the PR description"、"freshen the PR" 或希望重写现有 PR 描述时。生成的 PR 描述会根据变更复杂度自动调整深度，避免千篇一律的模板。
---

# Git Commit、Push 与 PR

从工作变更到已打开的 pull request，或重写现有的 PR 描述。

**询问用户：** 当本 skill 说 "ask the user" 时，使用平台的阻塞式提问工具（Claude Code 中为 `AskUserQuestion`，Codex 中为 `request_user_input`，Gemini 中为 `ask_user`）。如果不可用，请展示问题并等待回复。

## 模式检测

如果用户要求更新、刷新或重写现有的 PR 描述（且未提及提交或推送），则属于**仅描述更新**。用户可能还会提供侧重点（例如 "update the PR description and add the benchmarking results"）。请记录该侧重点，供 DU-3 使用。

对于仅描述更新，请遵循下方的"描述更新工作流"。否则，遵循完整工作流。

## 上下文

**如果你不是 Claude Code**，请跳到下方的"上下文回退"部分，运行其中的命令来收集上下文。

**如果你是 Claude Code**，下面六个带标签的区块包含预填充的数据。请直接使用它们——不要重新运行这些命令。

**Git 状态：**
!`git status`

**工作区 diff：**
!`git diff HEAD`

**当前分支：**
!`git branch --show-current`

**最近提交：**
!`git log --oneline -10`

**远程默认分支：**
!`git rev-parse --abbrev-ref origin/HEAD 2>/dev/null || echo 'DEFAULT_BRANCH_UNRESOLVED'`

**现有 PR 检查：**
!`gh pr view --json url,title,state 2>/dev/null || echo 'NO_OPEN_PR'`

### 上下文回退

**如果你是 Claude Code，跳过本节——上面的数据已经可用。**

运行以下单一命令收集所有上下文：

```bash
printf '=== STATUS ===\n'; git status; printf '\n=== DIFF ===\n'; git diff HEAD; printf '\n=== BRANCH ===\n'; git branch --show-current; printf '\n=== LOG ===\n'; git log --oneline -10; printf '\n=== DEFAULT_BRANCH ===\n'; git rev-parse --abbrev-ref origin/HEAD 2>/dev/null || echo 'DEFAULT_BRANCH_UNRESOLVED'; printf '\n=== PR_CHECK ===\n'; gh pr view --json url,title,state 2>/dev/null || echo 'NO_OPEN_PR'
```

---

## 描述更新工作流

### DU-1：确认意图

询问用户："Update the PR description for this branch?" 如果被拒绝，停止。

### DU-2：查找 PR

使用上下文中的当前分支和现有 PR 检查。如果当前分支为空（detached HEAD），报告无分支并停止。如果 PR 检查返回 `state: OPEN`，记录上下文中 PR 的 `url`——这是传递给下游的无歧义引用——然后继续到 DU-3。否则，报告没有打开的 PR 并停止。

### DU-3：编写并应用更新后的描述

读取当前 PR 描述，为后续的对比确认步骤做准备：

```bash
gh pr view --json body --jq '.body'
```

**生成更新后的标题和正文**——加载 `ce-pr-description` skill，并传入 DU-2 中的 PR URL（例如 `https://github.com/owner/repo/pull/123`）。即使从 worktree 或子目录调用，该 URL 也能保留仓库/PR 身份。如果用户提供了侧重点（例如 "include the benchmarking results"），将其作为自由文本的引导追加在 URL 之后。该 skill 会返回一个 `{title, body}` 块，不会直接应用或提示。

如果 `ce-pr-description` 返回 "not open" 或其他优雅退出消息，而非 `{title, body}` 对，请报告该消息并停止。

**证据决策：** `ce-pr-description` 默认会保留正文中已有的 `## Demo` 或 `## Screenshots` 块。如果用户的侧重点要求刷新或移除证据，请将该意图作为引导文本传递——skill 会遵循。如果正文中不存在证据块，且添加后有利于读者，请单独调用 `ce-demo-reel` 进行捕获，然后重新调用 `ce-pr-description`，并在引导中引用已捕获的证据。

**对比并确认**——简要解释新描述与旧描述相比覆盖了哪些不同的内容。这有助于用户决定是否应用；描述本身不应叙述这些差异。

- 如果用户提供了侧重点，确认它已被处理。
- 在应用前询问用户确认。

如果确认，使用返回的标题和正文进行应用：

```bash
gh pr edit --title "<returned title>" --body "$(cat <<'EOF'
<returned body>
EOF
)"
```

报告 PR URL。

---

## 完整工作流

### Step 1：收集上下文

使用上方的上下文。本步骤和 Step 3 所需的所有数据都已可用——不要重新运行这些命令。

远程默认分支的值类似于 `origin/main`。去掉 `origin/` 前缀。如果返回 `DEFAULT_BRANCH_UNRESOLVED` 或裸 `HEAD`，尝试：

```bash
gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name'
```

如果两者都失败，回退到 `main`。

如果当前分支为空（detached HEAD），说明需要分支。询问是否立即创建功能分支。
- 如果是，根据变更内容推导分支名，使用 `git checkout -b <branch-name>` 创建，并在后续工作流中使用该分支。
- 如果否，停止。

如果工作区干净（无暂存、修改或未跟踪文件），决定下一步：

1. 运行 `git rev-parse --abbrev-ref --symbolic-full-name @{u}` 检查上游分支。
2. 如果上游存在，运行 `git log <upstream>..HEAD --oneline` 查看未推送提交。

决策树：

- **在默认分支上，有未推送提交或无上游**——询问是否创建功能分支（不支持直接推送到默认分支）。如果是，创建并从 Step 5 继续。如果否，停止。
- **在默认分支上，全部已推送，无打开 PR**——报告无功能分支工作。停止。
- **在功能分支上，无上游**——跳过 Step 4，从 Step 5 继续。
- **在功能分支上，有未推送提交**——跳过 Step 4，从 Step 5 继续。
- **在功能分支上，全部已推送，无打开 PR**——跳过 Steps 4-5，从 Step 6 继续。
- **在功能分支上，全部已推送，有打开 PR**——报告已是最新。停止。

### Step 2：确定约定

提交消息和 PR 标题的优先级：

1. **上下文中的仓库约定**——遵循项目指令中指定的约定。不要重新读取；它们在会话开始时已加载。
2. **最近提交历史**——匹配最近 10 次提交的模式。
3. **默认**——`type(scope): description`（conventional commits）。

### Step 3：检查现有 PR

使用上下文中的当前分支和现有 PR 检查。如果分支为空，报告 detached HEAD 并停止。

如果 PR 检查返回 `state: OPEN`，记录 URL——这是现有 PR 流程。继续到 Step 4 和 Step 5（提交任何待处理工作），然后跳到 Step 7 询问是否重写描述。仅在用户确认重写时才运行 Step 6（通过 `ce-pr-description` 生成新描述）；Step 7 的现有 PR 子路径会消费 Step 6 产生的 `{title, body}`。否则（没有打开 PR），按顺序继续 Steps 6、7、8。

### Step 4：分支、暂存与提交

1. 如果在默认分支上，先使用 `git checkout -b <branch-name>` 创建功能分支。
2. 扫描变更文件，查看是否存在自然可区分的关注点。如果文件明显分组为独立的逻辑变更，最多创建 2-3 个独立提交。仅在文件级别分组（不使用 `git add -p`）。如果不明确，一个提交即可。
3. 在单次调用中暂存并提交每组。避免 `git add -A` 或 `git add .`。遵循 Step 2 的约定：
   ```bash
   git add file1 file2 file3 && git commit -m "$(cat <<'EOF'
   commit message here
   EOF
   )"
   ```

### Step 5：推送

```bash
git push -u origin HEAD
```

### Step 6：生成 PR 标题和正文

Step 1 中的工作区 diff 仅在调用时显示未提交变更。PR 描述必须覆盖 PR 中的**所有提交**。

**检测基础分支和远程。** 按以下顺序解析基础分支和远程（基于 fork 的 PR 可能使用 `origin` 以外的远程）。停在第一个成功的：

1. **PR 元数据**（如果在 Step 3 中找到现有 PR）：
   ```bash
   gh pr view --json baseRefName,url
   ```
   提取 `baseRefName`。从 PR URL 中匹配 `owner/repo`，并与 `git remote -v` 的 fetch URL 对比以找到基础远程。回退到 `origin`。
2. **上下文中的远程默认分支**——如果已解析，去掉 `origin/` 前缀。使用 `origin`。
3. **GitHub 元数据：**
   ```bash
   gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name'
   ```
   使用 `origin`。
4. **常用名称**——按顺序检查 `main`、`master`、`develop`、`trunk`：
   ```bash
   git rev-parse --verify origin/<candidate>
   ```
   使用 `origin`。

如果都未解析，请用户指定目标分支。

**收集完整的分支 diff（在证据决策之前）。** Step 1 中的工作区 diff 仅反映调用时的未提交变更——在常见的"功能分支，全部已推送，有打开 PR"路径上，Step 1 会跳过提交/推送步骤，工作区 diff 为空。下方的证据决策需要真实的分支 diff 来判断行为是否可观察，因此针对上面解析出的基础分支显式计算：

```bash
git rev-parse --verify <base-remote>/<base-branch> >/dev/null 2>&1 \
  || git fetch --no-tags <base-remote> <base-branch>
git diff <base-remote>/<base-branch>...HEAD
```

使用该分支 diff（而非工作区 diff）进行证据决策。如果分支 diff 为空（例如 HEAD 已合并到基础分支，或分支没有独特提交），跳过证据提示并继续委托。

**证据决策（在委托之前）。** 如果分支 diff 改变了可观察行为（UI、CLI 输出、带有可运行代码的 API 行为、生成产物、工作流输出），且证据未被其他因素阻塞（凭据不可用、付费服务、仅部署基础设施、硬件），询问："This PR has observable behavior. Capture evidence for the PR description?"

- **立即捕获**——加载 `ce-demo-reel` skill，并传入从分支 diff 推断出的目标描述。ce-demo-reel 返回 `Tier`、`Description` 和 `URL`。记录捕获的证据，以便作为自由文本引导传递给 `ce-pr-description`（例如 "include the captured demo: <URL> as a `## Demo` section"）或在应用前拼接到返回的正文中。如果捕获返回 `Tier: skipped` 或 `URL: "none"`，则不带证据继续。
- **使用现有证据**——询问 URL 或 markdown 嵌入，然后作为自由文本引导传递给 `ce-pr-description` 或在应用前拼入。
- **跳过**——不带证据部分继续。

当证据不可能时（仅文档、仅 markdown、仅 changelog、仅发布元数据、仅 CI/配置、仅测试，或纯内部重构），不问直接跳过。

**将标题和正文生成委托给 `ce-pr-description`。** 加载 `ce-pr-description` skill：

- **对于新 PR**（Step 3 中未找到现有 PR）：使用 `base:<base-remote>/<base-branch>` 调用，传入前面已解析的基础分支，这样即使分支指向非默认基础（例如 `develop`、`release/*`），`ce-pr-description` 也能描述正确的提交范围。将任何已捕获证据的上下文或用户侧重点作为自由文本引导追加（例如 "include the captured demo: <URL> as a `## Demo` section"）。
- **对于现有 PR**（Step 3 中找到）：使用 Step 3 上下文中的完整 PR URL 调用（例如 `https://github.com/owner/repo/pull/123`）。即使从 worktree 或子目录调用，该 URL 也能保留仓库/PR 身份；skill 会读取 PR 自身的 `baseRefName`，因此不需要 `base:` 覆盖。将任何侧重点引导作为自由文本追加在 URL 之后。

`ce-pr-description` 返回一个 `{title, body}` 块。它内部已应用价值优先的写作原则、提交分类、尺寸调整、叙事框架、写作语气、视觉传达、编号规则以及 Compound Engineering badge 页脚。在 Step 7 中逐字使用返回值；除非需要针对性调整（例如拼接本步骤捕获但未作为引导文本传递的证据块），否则不要手动叠加编辑。

如果 `ce-pr-description` 返回优雅退出消息而非 `{title, body}`（例如 PR 已关闭、无提交可描述、基础引用未解析），请报告该消息并停止——不要创建或编辑 PR。

### Step 7：创建或更新 PR

#### 新 PR（Step 3 中无现有 PR）

使用 `ce-pr-description` 返回的 `{title, body}`：

```bash
gh pr create --title "<returned title>" --body "$(cat <<'EOF'
<returned body>
EOF
)"
```

保持标题在 72 个字符以内；`ce-pr-description` 已 emit 该范围内的 conventional-commit 标题。

#### 现有 PR（Step 3 中找到）

新提交已通过 Step 5 推送到 PR。报告 PR URL，然后询问是否重写描述。

- 如果**是**，立即运行 Step 6 通过 `ce-pr-description` 生成 `{title, body}`（传入现有 PR URL 作为 `pr:`），然后应用返回的标题和正文：

  ```bash
  gh pr edit --title "<returned title>" --body "$(cat <<'EOF'
  <returned body>
  EOF
  )"
  ```

- 如果**否**——完全跳过 Step 6 并结束。当用户拒绝重写时，不要运行委托或证据捕获。

### Step 8：报告

输出 PR URL。
