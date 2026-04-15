---
name: ce-pr-description
description: "为当前分支的提交或指定 PR 撰写或重新生成以价值为导向的拉取请求描述（标题 + 正文）。当用户说 'write a PR description'、'refresh the PR description'、'regenerate the PR body'、'rewrite this PR'、'freshen the PR'、'update the PR description'、'draft a PR body for this diff'、'describe this PR properly'、'generate the PR title'，或粘贴 GitHub PR URL / #NN / 编号时使用。也供 git-commit-push-pr（单 PR 流程）和 ce-pr-stack（每层堆栈描述）内部调用，以便所有调用者共享统一的写作风格。输入为自然语言提示词。PR 引用（完整的 GitHub PR URL、`pr:561`、`#561` 或单独的裸数字）用于选择特定 PR；其他内容均视为默认 'describe my current branch' 模式的可选引导。返回结构化的 {title, body}，由调用者通过 gh pr edit 或 gh pr create 应用——本 skill 从不自行编辑 PR，也从不提示确认。"
argument-hint: "[PR 引用，例如 pr:561 | #561 | URL] [自由文本引导]"
---

# CE PR Description

为拉取请求的工作生成 conventional-commit 风格的标题和以价值为导向的正文。返回结构化的 `{title, body}`，由调用者自行应用——本 skill 不会调用 `gh pr edit` 或 `gh pr create`，也不会提示交互式确认。

为什么要单独做一个 skill：多个调用者需要相同的写作逻辑，但不需要 `git-commit-push-pr` 中那种单 PR 的交互式脚手架。`ce-pr-stack` 的分层工作流会将其作为 batch 每运行一次；`git-commit-push-pr` 在其完整流程和刷新模式路径中调用它。提取出来可以保持写作原则的唯一真实来源。

**命名理由：** `ce-pr-description`，而不是 `git-pr-description`。堆栈和 PR 创建是 GitHub 的功能；名称中的 "PR" 指的是 GitHub 产物。使用 `ce-` 前缀符合未来插件 skill 的命名约定；同级的 `git-*` skill 稍后也会重命名为 `ce-*`，而这个 skill 直接从这里开始。

---

## 输入

输入为自由格式提示词。将其解析为两部分：

- **PR 引用（如果存在）。** 以下任一模式都算作 PR 引用：完整的 GitHub PR URL（`https://github.com/owner/repo/pull/NN`）、`pr:<number>` 或 `pr:<URL>`、裸井号形式（`#NN`），或参数仅是一个数字（`561`）。提取 PR 引用后，将参数的其余部分视为引导文本。
- **其他所有内容都是引导文本**（一个 "focus" 提示词，例如 "emphasize the benchmarks" 或 "do a good job with the perf story"）。它可以与 PR 引用结合使用，也可以单独存在。

不需要特定语法——将参数视为自然语言，识别其中存在的任何 PR 引用。如果没有 PR 引用，默认描述当前分支。

### 模式选择

| 调用者传入的内容 | 模式 |
|---|---|
| 无 PR 引用（空参数或仅引导文本） | **当前分支模式** — 描述 HEAD 与仓库默认 base 之间的提交 |
| PR 引用（URL、`pr:`、`#NN` 或裸数字） | **PR 模式** — 描述指定的 PR |

引导文本始终可选。如果存在，请将其与基于 diff 的叙事结合使用；不要让它覆盖价值优先原则，也不要让它捏造 diff 不支持的内容。

**可选的 `base:<ref>` 覆盖（仅当前分支模式）。** 当调用者已经知道目标 base 分支时（例如 `git-commit-push-pr` 已检测到 `origin/develop` 或 `origin/release/2026-04` 作为目标），它可以传入 `base:<ref>` 来显式固定 base。该引用必须在本地可解析。这会覆盖当前分支模式的自动检测；PR 模式会忽略它（PR 已经通过 `baseRefName` 定义了自己的 base）。大多数调用不需要这个——自动检测（现有 PR 的 `baseRefName` → `origin/HEAD`）已覆盖常见情况。

**示例**：

- `ce-pr-description` → 当前分支，无 focus，自动检测 base
- `ce-pr-description emphasize the benchmarks` → 当前分支，focus = "emphasize the benchmarks"
- `ce-pr-description base:origin/develop` → 当前分支，base 固定为 `origin/develop`
- `ce-pr-description base:origin/develop emphasize perf` → 同上 + focus
- `ce-pr-description pr:561` → PR #561，无 focus
- `ce-pr-description #561 do a good job with the perf story` → PR #561，focus = "do a good job with the perf story"
- `ce-pr-description https://github.com/foo/bar/pull/561 emphasize safety` → foo/bar 中的 PR #561，focus = "emphasize safety"

## 输出

返回包含两个字段的结构化结果：

- **`title`** -- conventional-commit 格式：`type: description` 或 `type(scope): description`。少于 72 个字符。根据意图（而非文件类型）选择 `type`（feat/fix/refactor/docs/chore/perf/test）。选择最窄且有用的 `scope`（skill 或智能体名称、CLI 区域或共享标签）；当没有单一标签能增加清晰度时省略。
- **`body`** -- 遵循以下写作原则的 markdown。

由调用者决定是通过 `gh pr edit`、`gh pr create` 应用，还是丢弃。本 skill 不会自行调用这些命令。

---

## 本 skill 不会做的事

- 不进行交互式确认提示。如果 diff 在某些重要方面存在歧义（例如 focus 提示词与实际变更冲突），请在返回的输出中说明歧义或上报给调用者——不要直接向用户提问。
- 不切换分支。当前分支模式描述用户当前 checkout 中的 HEAD；PR 模式描述指定的 PR。两种模式都不会 checkout 到其他分支。
- 不做 compare-and-confirm 叙事（"与上一版相比有什么变化"）。描述的是最终状态；调用者负责任何 compare-and-confirm 的框架。
- 不自动通过 `gh pr edit` 或 `gh pr create` 应用。返回输出后停止。

交互式脚手架（确认提示、compare-and-confirm、应用步骤）由调用者负责。

---

## 步骤 1：解析 diff 和提交列表

解析输入（见上文 输入 部分），并根据选择的模式分支。

### 当前分支模式（未给出 PR 引用时的默认模式）

按以下优先级确定用于比较的 base：

1. **调用者提供的 `base:<ref>`** — 如果存在，原样使用。调用者断言这是正确的 base。该引用必须在本地可解析。
2. **现有 PR 的 `baseRefName`** — 如果当前分支在此仓库上已有一个开放的 PR，则使用该 PR 的 base。适用于针对非默认 base（例如 `develop`）的功能分支，且 PR 已经开放的情况。
3. **仓库默认 (`origin/HEAD`)** — 对于尚未创建 PR 且调用者未提供 base 的分支，作为回退。

```bash
# 检测当前分支（如果处于 detached HEAD 则失败）
CURRENT_BRANCH=$(git branch --show-current)
if [ -z "$CURRENT_BRANCH" ]; then
  echo "Detached HEAD — 当前分支模式需要一个分支。请改为传入 PR 引用。"
  exit 1
fi

# 优先级：调用者提供的 base: > 现有 PR 的 baseRefName > origin/HEAD
if [ -n "$CALLER_BASE" ]; then
  BASE_REF="$CALLER_BASE"
else
  EXISTING_PR_BASE=$(gh pr view --json baseRefName --jq '.baseRefName' 2>/dev/null)
  if [ -n "$EXISTING_PR_BASE" ]; then
    BASE_REF="origin/$EXISTING_PR_BASE"
  else
    BASE_REF=$(git rev-parse --abbrev-ref origin/HEAD 2>/dev/null)
    BASE_REF="${BASE_REF:-origin/main}"
  fi
fi
```

如果 `$BASE_REF` 在本地无法解析（`git rev-parse --verify "$BASE_REF"` 失败），调用者（或用户）需要先 fetch。请优雅地退出并返回 `"Base ref $BASE_REF does not resolve locally. Fetch it before invoking the skill."` — 不要尝试恢复。

收集 merge base、提交列表和完整 diff：

```bash
MERGE_BASE=$(git merge-base "$BASE_REF" HEAD) && echo "MERGE_BASE=$MERGE_BASE" && echo '=== COMMITS ===' && git log --oneline $MERGE_BASE..HEAD && echo '=== DIFF ===' && git diff $MERGE_BASE...HEAD
```

如果提交列表为空，请报告 `"No commits between $BASE_REF and HEAD"` 并优雅退出——没有什么可描述的。

如果在步骤 1 中找到了现有 PR，还要捕获其正文，以便在步骤 3 中进行证据保留。

### PR 模式（当输入包含 PR 引用时）

将引用规范化为 `gh pr view` 可接受的形式：裸数字（`561`）、完整 URL（`https://github.com/owner/repo/pull/561`），或从 `pr:561` 或 `#561` 中提取的数字。`gh pr view` 的位置参数接受裸数字、URL 和分支名——不接受 `owner/repo#NN` 简写。对于没有 URL 的跨仓库数字引用，调用者会使用 `-R owner/repo`；本 skill 接受完整 URL 作为最简单的跨仓库路径，这也是大多数调用者使用的方式。

```bash
gh pr view <pr-ref> --json number,state,title,body,baseRefName,baseRefOid,headRefName,headRefOid,headRepository,headRepositoryOwner,isCrossRepository,commits,url
```

关键 JSON 字段：`headRefOid`（PR head SHA — 优先于索引 `commits`）、`baseRefOid`（base 分支 SHA）、`headRepository` + `headRepositoryOwner`（PR 源仓库）、`isCrossRepository`。没有 `baseRepository` 字段 —— base 仓库就是 `gh pr view` 本身查询的仓库。

如果返回的 `state` 不是 `OPEN`，请报告 `"PR <number> is <state> (not open); cannot regenerate description"` 并优雅退出，不输出任何内容。期望 `{title, body}` 的调用者必须处理这种空情况。

**通过解析 URL 的 `<owner>/<repo>` 路径段并与 `git remote get-url origin` 比较（去掉 `.git` 后缀；同时处理 `git@github.com:owner/repo` 和 `https://github.com/owner/repo` 两种形式）来确定 PR 是否位于当前工作目录的仓库中。** 如果 URL 仓库与 `origin` 的仓库匹配，则走本地 git 路径（Case A）。否则走仅 API 路径（Case B）。裸数字和 `#NN` 形式隐式指向当前仓库 → Case A。

**Case A → Case B 回退：** 即使 URL 仓库与 `origin` 匹配，本地克隆也可能无法用于该 PR 的引用 —— 浅克隆、缺少 base 分支的 detached 状态、离线、认证问题、GHES 异常。如果 Case A 的 fetch 或 `git merge-base` 失败，请回退到 Case B，而不是让 skill 失败。在面向调用者的输出中注明此次回退。

**Case A — PR 位于当前仓库中：**

直接从上述 JSON 响应中的 `headRefOid` 读取 PR head SHA。一次性 fetch base ref 和 head SHA（当引用已在本地时，fetch 是幂等的）：

```bash
PR_HEAD_SHA=<headRefOid from JSON>
git fetch --no-tags origin <baseRefName> $PR_HEAD_SHA
```

在下游命令中使用显式的 `$PR_HEAD_SHA` 可以避免 `FETCH_HEAD` 的多引用排序问题（`git rev-parse FETCH_HEAD` 只返回第一个 fetch 引用的 SHA，这会静默破坏多引用 fetch）。

```bash
MERGE_BASE=$(git merge-base origin/<baseRefName> $PR_HEAD_SHA) && echo "MERGE_BASE=$MERGE_BASE" && echo '=== COMMITS ===' && git log --oneline $MERGE_BASE..$PR_HEAD_SHA && echo '=== DIFF ===' && git diff $MERGE_BASE...$PR_HEAD_SHA
```

如果显式 SHA fetch 被拒绝（在 GitHub 上很少见，但在某些禁止 fetch 非 tip SHA 的 GHES 配置中可能发生），请回退到 fetch `refs/pull/<number>/head` 并通过 pull-ref 模式从 `.git/FETCH_HEAD` 读取 PR head SHA：

```bash
git fetch --no-tags origin "refs/pull/<number>/head"
PR_HEAD_SHA=$(awk '/refs\/pull\/[0-9]+\/head/ {print $1; exit}' "$(git rev-parse --git-dir)/FETCH_HEAD")
```

**Case B — PR 位于不同的仓库中：**

完全跳过本地 git。从 API 读取 diff 和提交列表：

```bash
gh pr diff <pr-ref>
gh pr view <pr-ref> --json commits --jq '.commits[] | [.oid[0:7], .messageHeadline] | @tsv'
```

相同的分类/框架/写作流程。在面向调用者的输出中注明使用了 API 回退。

同时捕获现有 PR 正文以便在步骤 3 中进行证据保留（两种情况都适用）。

---

## 步骤 2：在写作前对提交进行分类

扫描提交列表并对每个提交进行分类：

- **Feature commits** — 实现 PR 目的的提交（新功能、有意图的重构、设计变更）。这些是描述的主导。
- **Fix-up commits** — 迭代工作（代码审查修复、lint 修复、测试修复、rebase 解决、样式清理）。对读者不可见。

在衡量描述大小时，要在心里减去 fix-up 提交：一个有 12 个提交但 9 个是 fix-up 的 PR，实际上是一个 3 提交的 PR。

---

## 步骤 3：决定是否保留证据

根据完整分支 diff 判断是否可以捕获证据。

**可以捕获证据** 当 diff 改变了可从工作区演示的可观察行为时：UI、CLI 输出、带有可运行代码的 API 行为、生成的产物或工作流输出。

**无法捕获证据** 当变更属于以下情况时：
- 仅文档、仅 markdown、仅 changelog、仅发布元数据、仅 CI/配置、仅测试，或纯内部重构
- 需要不可用凭证、付费/云服务、bot token、仅部署基础设施或未提供硬件的行为

**本 skill 不会提示用户** 去捕获证据。决策逻辑如下：

1. **PR 模式调用**（任何形式：裸数字、`#NN`、`pr:<N>` 或完整 URL —— 任何能解析为现有 PR 且我们已获取其正文的情况）**且现有正文包含 `## Demo` 或 `## Screenshots` 章节并嵌有图片：** 除非引导文本要求刷新或移除，否则原样保留。将保留的区块包含在返回的正文中。这适用于调用者使用的任何输入形式；关键在于 PR 存在且其正文已被读取。
2. **当前分支模式或 PR 模式但没有证据区块：** 完全省略证据章节。如果调用者想要捕获证据，调用者负责单独调用 `ce-demo-reel` 并将结果拼接进来，或者在捕获后要求本 skill 用更新的引导文本重新生成。

不要将测试输出标记为 "Demo" 或 "Screenshots"。将任何保留的证据区块放在 Compound Engineering badge 之前。

---

## 步骤 4：在确定大小前先构建叙事框架

阐明 PR 的叙事框架：

1. **Before**：什么坏了、受限或不可能？（一句话。）
2. **After**：现在有什么变得可能或改进了？（一句话。）
3. **Scope rationale**（仅当有 2+ 个看起来可分离的关切时）：为什么它们一起发布？（一句话。）

这个框架将成为开篇。对于小而简单的 PR，"after" 这句话本身可能就是整个描述。

---

## 步骤 5：评估变更大小

评估大小（文件数、diff 量）和复杂度（设计决策、权衡、跨领域关切）以选择描述深度：

| 变更画像 | 描述方式 |
|---|---|
| 小 + 简单（拼写错误、配置、依赖升级） | 1-2 句话，无标题。少于 ~300 个字符。 |
| 小 + 非平凡（bug 修复、行为变更） | 简短叙事，~3-5 句话。除非有两个不同的关切，否则不用标题。 |
| 中等功能或重构 | 叙事框架（before/after/scope），然后说明改了什么以及为什么。点出设计决策。 |
| 大或架构上重要 | 完整叙事：问题背景、方案（以及为什么）、关键决策、迁移/回滚（如果相关）。 |
| 性能改进 | 如果有的话，包含前后测量数据。Markdown 表格效果很好。 |

如果有疑问，越短越好。让描述的权重与变更的权重相匹配。

---

## 步骤 6：应用写作原则

### 写作风格

如果仓库在上下文中有记录的风格偏好，请遵循。否则：

- 主动语态。不使用破折号或 `--` 替代；使用句号、逗号、冒号或括号。
- 变换句子长度。不要连续出现三个长度相似的句子。
- 不要提出一个主张后立即解释它。相信读者。
- 平实英语。技术术语可以；商业术语绝不。
- 无填充词："it's worth noting"、"importantly"、"essentially"、"in order to"、"leverage"、"utilize"。
- 数字用阿拉伯数字（"3 files"），不用单词（"three files"）。

### 写作原则

- **以价值为先导**：开篇应是现在可以实现或修复了什么，而不是什么被移动了。更隐蔽的失败是以机制为先导（"Replace the hardcoded capture block with a tiered skill"），而不是结果（"Evidence capture now works for CLI tools and libraries, not just web apps"）。
- **无孤立的导言段落**：如果描述中任何地方使用了 `##` 标题，导言也必须在一个标题下（例如 `## Summary`）。对于没有章节的很短描述，裸段落即可。
- **描述净结果，而不是旅程**：描述涵盖最终状态，而不是你如何到达那里的过程。没有迭代历史、调试步骤、中间失败，或开发过程中发现并修复的 bug。这同样适用于为现有 PR 重新生成时：从当前状态重写，而不是作为自上一版以来变化的日志。例外：对理解设计选择至关重要的过程细节。
- **当提交冲突时，相信最终 diff**：提交列表是辅助上下文，不是唯一真实来源。如果提交描述了后来被修改或撤销的中间步骤，请根据完整分支 diff 描述最终状态。
- **解释非显而易见的部分**：如果 diff 不言自明，就不要叙述它。把篇幅花在 diff 没有展示的东西上：为什么选这个方案、什么被拒绝了、审查者应该注意什么。
- **只在有价值时使用结构**：标题、项目符号和表格帮助理解，而不是强制的模板章节。
- **数据用 Markdown 表格**：前后对比、性能数字或选项权衡用表格传达效果很好。
- **无空章节**：如果某个章节不适用，就省略它。不要写 "N/A" 或 "None"。
- **测试计划 — 仅当非显而易见时**：当测试需要审查者想不到的边界情况、难以验证的行为或特定设置时才包含。当 "run the tests" 是唯一有用的指导时省略。当分支添加了测试文件时，说明它们覆盖了什么。

### 视觉传达

仅当变更在结构上足够复杂，以至于审查者仅凭文字难以重建心理模型时，才包含视觉辅助。

**核心区分 — 结构 vs 并行变体：**

- 当变更具有**拓扑结构**时，使用 **Mermaid 图表** —— 具有定向关系的组件（调用、流、依赖、状态转换、数据路径）。图表能以表格无法表达的方式传达 "A 与 B 通信，B 与 C 通信，C 不回传 A"。
- 当变更具有**单一形状的并行变体**时，使用 **markdown 表格** —— N 个共享相同属性但值不同的事物。表格能清晰地表达 "option 1 costs X, option 2 costs Y, option 3 costs Z"。

架构变更几乎总是拓扑结构（组件 + 边），所以 Mermaid 通常是正确选择 —— 一个 "相互作用的组件" 表格会丢失边，变成扁平列表。表格只保留给真正的并行数据：前后测量、选项权衡、标志矩阵、配置枚举。

**何时包含（架构/流优先使用 Mermaid，而非表格）：**

| PR 变更了... | 视觉辅助 |
|---|---|
| 涉及 3+ 个相互作用组件的架构（组件具有*定向关系* —— 谁调用谁、谁拥有什么、哪个 skill 委托给哪个） | **Mermaid** 组件或交互图。不要用表格替代 —— 表格无法展示边。 |
| 具有非显而易见顺序的多步骤工作流或数据流 | **Mermaid** 流程图 |
| 具有 3+ 个状态和非平凡转换的状态机 | **Mermaid** 状态图 |
| 具有 3+ 个相关实体的数据模型变更 | **Mermaid** ERD |
| 前后性能或行为测量（同一指标，不同值） | **Markdown 表格** |
| 选项或标志权衡（跨变体评估相同属性） | **Markdown 表格** |
| 功能矩阵 / 兼容性网格 | **Markdown 表格** |

**有疑问时，问自己："信息是有边（A -> B）还是有行（attribute × variant）？"** 有边 → Mermaid。有行 → 表格。架构几乎按定义就是有边的。

**何时跳过任何视觉辅助：**
- 大小评估为 "1-2 句话"
- 文字已经能清晰传达
- 图表只是视觉上重述 diff
- 机械性变更（重命名、依赖升级、配置、格式化）

**格式细节：**
- **Mermaid**（拓扑的默认选择）。通常 5-10 个节点，真正复杂的变更最多 15 个。使用 `TB` 方向。源码应作为 fallback 可读。
- 需要丰富框内内容的注释流使用 **ASCII 图**。最大 80 列。
- 仅对并行变体数据使用 **Markdown 表格**。
- 放在相关位置内联，而不是单独的章节。
- 当视觉与文字冲突时，以文字为准。

在包含之前验证生成的图表是否与变更一致。

### 编号和引用

绝不要在 PR 描述中用 `#` 作为列表项前缀 —— GitHub 会将 `#1`、`#2` 解释为 issue 引用并自动链接。

引用实际的 GitHub issue 或 PR 时，使用 `org/repo#123` 或完整 URL。除非已验证，否则不要使用裸 `#123`。

### 应用 focus 提示词

如果提供了 `focus:` 提示词，请将其与基于 diff 的叙事结合使用。将 focus 视为引导，而非覆盖：不要捏造 diff 不支持的内容，也不要因为 focus 没有提到就压制 diff 要求的重要内容。当 focus 与 diff 存在实质性分歧时（例如 focus 说 "include benchmarking" 但 diff 中没有基准测试），请以调用者可见的方式注明冲突（留下简短的行内注释或上报给调用者），而不是捏造内容。

---

## 步骤 7：撰写标题

标题格式：`type: description` 或 `type(scope): description`。

- **Type** 按意图选择，而不是按文件扩展名。`feat` 表示新功能，`fix` 表示 bug 修复，`refactor` 表示行为保留的变更，`docs` 表示仅文档，`chore` 表示工具/维护，`perf` 表示性能，`test` 表示仅测试。
- **Scope**（可选）是最窄且有用的标签：skill/智能体名称、CLI 区域或共享区域。当没有单一标签能增加清晰度时省略。
- **Description** 使用祈使语气、小写，总共少于 72 个字符。无句尾句号。
- 如果仓库近期提交中有可见的标题约定，请遵循它们。

破坏性变更使用 `!`（例如 `feat!: ...`）或在正文中用 `BREAKING CHANGE:` 脚注说明。

---

## 步骤 8：撰写正文

按以下顺序组装正文：

1. **开篇** — 步骤 4 的叙事框架，采用步骤 5 选择的深度。如果描述在其他地方使用了任何 `##` 标题，开篇也必须在一个标题下（例如 `## Summary`）；否则使用裸段落。
2. **正文章节** — 仅保留对本次变更有价值的章节：改了什么以及为什么、设计决策、数据表格、复杂度足够时使用的视觉辅助。完全跳过空章节。
3. **Test plan** — 仅当根据写作原则非显而易见时才包含。否则省略。
4. **Evidence block** — 仅当步骤 3 存在保留的区块时才包含。不要捏造或占位。
5. **Compound Engineering badge** — 在 `---` 分隔线后追加 badge 页脚。如果现有正文（针对 `pr:` 输入）已包含 badge，则跳过。

**Badge：**

```markdown
---

[![Compound Engineering](https://img.shields.io/badge/Built_with-Compound_Engineering-6366f1)](https://github.com/EveryInc/compound-engineering-plugin)
![HARNESS](https://img.shields.io/badge/MODEL_SLUG-COLOR?logo=LOGO&logoColor=white)
```

**Harness lookup：**

| Harness | `LOGO` | `COLOR` |
|---------|--------|---------|
| Claude Code | `claude` | `D97757` |
| Codex | (omit logo param) | `000000` |
| Gemini CLI | `googlegemini` | `4285F4` |

**Model slug：** 将空格替换为下划线。如果已知，在括号中追加上下文窗口和思考级别。示例：`Opus_4.6_(1M,_Extended_Thinking)`、`Sonnet_4.6_(200K)`、`Gemini_3.1_Pro`。

---

## 步骤 9：返回 `{title, body}`

将撰写好的标题和正文返回给调用者。不要调用 `gh pr edit`、`gh pr create` 或任何其他变更性命令。不要请求用户确认。由调用者负责应用。

将返回格式化为带有清晰标签的区块，以便调用者可以干净地提取：

```
=== TITLE ===
<title line>

=== BODY ===
<body markdown>
```

如果步骤 1 已优雅退出（PR 已关闭/合并、范围无效、提交列表为空），则不返回标题或正文 —— 只返回原因字符串。

---

## 跨平台注意事项

本 skill 不会直接提问。如果 diff 在某些调用者应该决定的事情上存在歧义（例如 focus 与实际变更冲突，或证据技术上可以捕获但调用者没有预先准备），请在返回的输出中或通过简短的调用者说明来表明歧义 —— 不要调用平台的问题工具。

需要向用户提问的调用者负责使用各自平台的阻塞式问题工具（Claude Code 中的 `AskUserQuestion`、Codex 中的 `request_user_input`、Gemini 中的 `ask_user`）在调用本 skill 之前或之后进行提问。
