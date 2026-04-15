---
title: "Git 工作流 skill 需要为分支、推送和 PR 状态引入显式状态机"
category: skill-design
date: 2026-03-27
module: plugins/compound-engineering/skills/git-commit and git-commit-push-pr
problem_type: best_practice
component: tooling
symptoms:
  - Detached HEAD 可能落入无效的推送或 PR 路径
  - 仅有未跟踪文件的工作可能被误判为干净的工作树
  - PR 检测可能选错 PR 或错误处理无 PR 的情况
  - 默认分支工作流可能尝试执行"从默认分支开 PR"的无效行为
root_cause: missing_workflow_step
resolution_type: workflow_improvement
severity: high
tags:
  - git-workflows
  - skill-design
  - state-machine
  - detached-head
  - gh-cli
  - pr-detection
  - default-branch
---

# Git 工作流 skill 需要为分支、推送和 PR 状态引入显式状态机

## 问题

`git-commit` 和 `git-commit-push-pr` skill 积累了分支状态和 PR 状态的 bug，因为它们用宽泛的散文描述 Git 流程，而不是将工作流建模为一系列显式状态检查序列。微小的措辞改动不断导致 detached HEAD、未跟踪文件、上游检测、默认分支推送和 PR 查找等方面的回归。

## 症状

- 从 detached HEAD 可能执行到 `git push -u origin HEAD`，Git 会拒绝推送，因为 `HEAD` 不是分支引用
- 仅有未跟踪文件的仓库可能被当作"无变化"，因为 `git diff HEAD` 对未跟踪文件为空
- 无 PR 的分支可能触发看起来像致命错误的路径，而不是预期的"该分支无 PR"状态
- `gh pr list --head "<branch>"` 可能匹配到另一个 fork 中同名分支的无关 PR
- 默认分支上的干净工作树流程可能推送默认分支提交，然后尝试从默认分支向自身开 PR

## 无效的做法

- 单次提前获取 `git branch --show-current` 结果并在后续引用。一旦工作流创建了分支，先前的值就过时了。
- 使用 `git diff HEAD` 作为"有变化"的定义。它未考虑未跟踪文件。
- 将 `gh pr view` 的每个非零退出都视为致命失败。"该分支无 PR"通常是一种正常的分支状态。
- 让 shell 工具将预期的 `gh pr view` 非零退出显示为可见的失败步骤。即使逻辑正确恢复，UX 看起来也是坏的，并会促使未来的编辑转向不太正确的命令。
- 从 `gh pr view` 切换到 `gh pr list --head "<branch>"` 以避开无 PR 错误路径。这改善了体验但削弱了正确性，因为 `gh pr list` 无法区分 `<owner>:<branch>`。
- 在重新检查当前分支是否仍是默认分支之前添加"干净工作树"快速路径。这让工作流跳过了功能分支安全门，直接走向了无效的推送/PR 转换。

## 解决方案

将 skill 视为一个小型状态机。对于每个转换，直接运行回答下一个问题的命令，然后根据结果分支，而不是用散文将状态向前传递。

### 1. 使用 `git status` 作为工作树干净程度的唯一真相来源

使用第 1 步的 `git status` 结果来判断树是否干净。这涵盖了已暂存、已修改和未跟踪的文件。

```text
干净的工作树：
- 无已暂存文件
- 无已修改文件
- 无未跟踪文件
```

不要使用 `git diff HEAD` 作为干净程度检查。

### 2. 每次分支变更转换后重新读取分支状态

当工作流从 detached HEAD 开始时：

```bash
git branch --show-current
git checkout -b <branch-name>
git branch --show-current
```

第二次 `git branch --show-current` 并非冗余。它将"skill 认为自己创建了分支 X"转换为"Git 说当前分支是 X"。

在默认分支安全检查之前应用相同的模式：

```bash
git branch --show-current
```

在需要决策的时刻再次运行它。不要依赖工作流早期捕获的分支值。

### 3. 将"上游存在"与"有未推送提交"分开

首先检查上游是否存在：

```bash
git rev-parse --abbrev-ref --symbolic-full-name @{u}
```

仅当成功时，才检查未推送提交：

```bash
git log <upstream>..HEAD --oneline
```

这避免了将"尚未配置上游"与"无需推送"混为一谈。

### 4. 优先使用当前分支的 `gh pr view` 语义，而非裸分支名搜索

对于"该分支是否已有 PR？"，使用：

```bash
gh pr view --json url,title,state
```

将其解释为状态检查：

- 返回 PR 数据 -> 当前分支存在 PR
- 非零退出且输出表明当前分支无 PR -> 预期的"尚无 PR"状态
- 任何其他失败 -> 真正的错误

当 shell/工具层将非零退出渲染为可怕的可见失败时，包装命令以便 skill 同时捕获输出和退出码，然后显式解释它们。用户应将"该分支无 PR"视为正常的状态转换，而不是一个损坏的 Bash 步骤。

这保持了 PR 检测与当前分支上下文的关联，而不是与可能在不同 fork 中重复使用的裸分支名关联。

### 5. 将默认分支安全门保持在推送/PR 转换之前

如果当前分支是 `main`、`master` 或解析出的默认分支，且工作流即将推送或创建 PR：

- 询问是否先创建功能分支
- 如果用户同意，创建分支并重新读取分支名
- 如果用户在 `git-commit-push-pr` 中拒绝，则停止，而不是尝试从默认分支开 PR

这防止了"推送默认分支，然后尝试不可能的 PR 流程"行为。

## 为什么这有效

Git 工作流在散文中看起来是线性的，但实际上是有状态的。Detached HEAD、缺失的上游、未跟踪的文件、存在/不存在的 PR 都是状态的独立维度。bug 模式总是相同的：skill 在某个时刻观察了一个维度，然后假设在后续转换后它仍然为真。

修复方法不是更多的散文。修复方法是在每个转换边界进行显式重新检查：

- 分支创建后检查分支状态
- 从 `git status` 而非部分 diff 判断干净程度
- 检查未推送提交前先检查上游存在性
- PR 存在性与当前分支绑定，而非仅与其名称绑定
- 任何推送/PR 转换前进行默认分支安全检查

这将脆弱的叙述转变为确定性控制流，具有少量清晰的状态转换。

## 修复过程中遇到的边界情况

这些不是假设性的担忧。每一个在修订 `git-commit` 和 `git-commit-push-pr` 时都真实出现过，而且 several "修复" 在流程的下一步引入了新 bug。

### 1. Detached HEAD 即使在看似"已处理"后仍可能作为后续 bug 重新出现

早期版本只在 PR 检测步骤中防护了 detached HEAD。这在工作流于 PR 检测前添加了"干净工作树"快捷方式时看起来没问题。在 detached HEAD 且有已提交的本地工作时，该快捷方式可能直接跳转到推送逻辑并命中：

```bash
git push -u origin HEAD
```

这会失败，因为 detached HEAD 不是分支引用。

教训：detached HEAD 必须在任何后续快捷方式能够绕过它之前处理。

### 2. 创建分支还不够；skill 必须重新读取 Git 所说的当前分支

另一个修订从 detached HEAD 创建了分支，但后续步骤仍描述为使用"第 1 步中的分支名"。如果第 1 步最初在 detached HEAD 中运行，那个先前的分支值是空的。后续的 PR 检测仍可能使用过时的空值。

教训：在 `git checkout -b <branch-name>` 之后，再次运行 `git branch --show-current` 并将该输出视为唯一可信的分支名。

### 3. 裸分支名 PR 查找解决了一个问题却制造了另一个

我们从 `gh pr view` 切换到了：

```bash
gh pr list --head "<branch>" --json url,title,state --jq '.[0] // empty'
```

因为 `gh pr view` 在没有 PR 时会显示非零退出。这改善了无 PR 路径，但引入了正确性问题：`gh pr list --head` 仅按分支名匹配，GitHub CLI 不支持该 flag 的 `<owner>:<branch>` 语法。在多 fork 仓库中，其他人的 PR 可能重用相同的分支名。

教训：对于"当前分支的 PR"，`gh pr view` 更安全，即使无 PR 状态必须显式解释。

### 4. "无 PR" 在工作流中不是错误，即使 CLI 以非零退出

改用 `gh pr list` 的最初原因是 `gh pr view` 在没有 PR 时会显示为命令失败。但对于这个工作流，"尚无 PR"通常是预期状态，应引向创建逻辑，而不是停止 skill。

教训：将预期的非零退出记录为状态转换，而非通用失败。

### 5. `git diff HEAD` 遗漏了最常见的提交场景之一：未跟踪文件

某个时刻 skill 使用 `git diff HEAD` 来判断是否存在工作。在仅有一个新建文件的仓库中，`git diff HEAD` 为空，尽管 `git status` 显示 `?? file`。

教训：仅含未跟踪文件的工作是一等场景。使用 `git status` 作为干净程度检查。

### 6. "无上游"和"无需推送"是不同的状态

一个早期的快捷方式将 `git log @{u}..HEAD` 的错误视为"无需推送"。这对于有本地提交但尚无上游的新功能分支是错误的。该分支仍需要首次推送。

教训：首先检查上游是否存在，然后检查是否有未推送提交。

### 7. 默认分支安全可能被便利快捷方式绕过

另一个修订添加了一个干净工作树快捷方式，说"如果有未推送提交，跳过提交并继续推送"。这在功能分支上有效，但意外地跳过了正常的"不要直接在 main/默认分支上工作"安全门。结果是：推送默认分支提交，然后走向 PR 创建。

教训：每条可能导致推送或 PR 创建的路径都必须经过默认分支安全检查。

### 8. 在默认分支上拒绝创建功能分支必须停止 PR 工作流

一个修复在干净工作树逻辑发现默认分支有未推送提交时询问用户是否先创建功能分支。但如果用户拒绝，工作流仍继续推送并尝试 PR 创建。这会导致不可能的"从默认分支向自身开 PR"情况。

教训：在 `git-commit-push-pr` 中，在默认分支上拒绝创建功能分支是停止条件，而非继续条件。

### 9. 干净工作树快捷方式同时与分支安全、PR 状态和上游状态交互

最难的 bug 来自"无本地编辑，但可能仍有工作要做"路径。这一单一逻辑分支必须回答以下所有问题：

- 当前分支是否 detached？
- 当前分支是否是默认分支？
- 该分支是否有上游？
- 是否有未推送提交？
- 是否已存在 PR？

遗漏任何一个检查都会产生新 bug。

教训：干净工作树快捷方式是 Git 工作流 skill 中风险最高的部分，因为它们同时结合了最多的状态维度。

### 10. Git 工作流 skill 异常容易陷入打地鼠式回归

所有这些修复的元模式是：

1. 改进一种失败模式
2. 发现另一个状态转换只是隐式建模的
3. 在散文中添加一个新分支
4. 发现新分支绕过了之前安全的一个检查点

教训：这些 skill 应像小型状态机一样设计和审查，而不是作为叙述性指令。在认为 skill 已修复之前，任何对一个状态转换的更改都应触发对所有相邻状态的遍历。

## 预防措施

- 对于 Git/GitHub skill，将工作流设计视为状态机，而非线性检查清单。
- 在决策点重新运行回答当前问题的命令。如果可能已发生变更命令，不要依赖早期收集的值。
- 使用 `git status` 判断"是否有本地工作？"，将 `git diff` 保留用于描述内容，而非判断是否存在工作。
- 当预期非零 CLI 退出代表状态时，显式建模它们，例如对无 PR 分支执行 `gh pr view`。
- 当工具将非零退出视觉上高亮为失败时，自行捕获退出码以进行预期状态探测，这样正确逻辑对用户来说仍看起来是正常的。
- 避免在多 fork 仓库中仅使用分支名进行 PR 检测。如果命令无法区分分支所有者，即使失败路径稍微麻烦一些，也优先使用感知当前分支的命令。
- 在每条可能导致推送或 PR 创建的路径中保留默认分支安全检查，包括"干净工作树但有未推送提交"快捷方式。
- 编辑 skill 逻辑时，在认为更改完成前手动遍历以下情况：
  - 有未提交更改的 detached HEAD
  - 有已提交但未推送工作的 detached HEAD
  - 仅含未跟踪文件
  - 无上游的功能分支
  - 有上游但无 PR 的功能分支
  - 有上游且已有 PR 的功能分支
  - 有未推送提交的默认分支
  - 非 `main` 的默认分支名，如 `develop` 或 `trunk`

## 相关问题

- [docs/solutions/skill-design/script-first-skill-architecture.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/miami-v2/docs/solutions/skill-design/script-first-skill-architecture.md)
- [docs/solutions/skill-design/pass-paths-not-content-to-subagents-2026-03-26.md](/Users/tmchow/conductor/workspaces/compound-engineering-plugin/miami-v2/docs/solutions/skill-design/pass-paths-not-content-to-subagents-2026-03-26.md)
