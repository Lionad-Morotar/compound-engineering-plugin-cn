---
title: "feat(resolve-pr-feedback): 跨调用聚类分析"
type: feat
status: completed
date: 2026-04-01
origin: docs/brainstorms/2026-04-01-cross-invocation-cluster-analysis-requirements.md
---

# resolve-pr-feedback 的跨调用聚类分析

## 概述

用跨调用感知信号替换 resolve-pr-feedback skill 中失效的验证循环重新进入门控信号，该信号检测同一 PR 上多次审查轮次中的重复反馈模式。变更涉及三个文件：`get-pr-comments` 脚本（数据）、SKILL.md（编排）和 pr-comment-resolver 智能体（聚类处理）。

## 问题框架

该 skill 的聚类分析有两个门控：数量（3+ 项）和验证循环重新进入（同一次调用中的第 2+ 次通过）。验证循环门控是失效的——自动化审查者在推送后几分钟才发布评论，但验证在推送后几秒就运行了。这使得数量成为唯一的门控，它错过了最有价值的场景：审查者在多轮中每轮发布 1-2 个关于同一类问题的线程。跨调用感知通过检查已解决的线程旁边是否有新线程来检测这种模式——这是多轮审查的证据。（参见 origin：`docs/brainstorms/2026-04-01-cross-invocation-cluster-analysis-requirements.md`）

## 需求追溯

- R1. 跨调用感知信号取代验证循环重新进入门控
- R2. 先前的解决 + 新反馈 = 重新进入信号，即使只有 1 个新项
- R3. 数量门控（3+）不变，与跨调用信号进行 OR 运算
- R4. 聚类输入包含新线程 + 先前线程（限制为最后 N 个）
- R5. 先前已解决的线程参与类别分配和空间分组
- R6. 解析器的三种评估模式：权宜之计（重做）、正确但不完整（调查兄弟节点）、健全且独立（仅上下文）
- R7. 聚类简报增加包含元数据的 `<prior-resolutions>` 元素
- R8. 会话内验证循环归入跨调用信号
- R9. 零额外 GraphQL 调用——扩展现有查询的 jq 过滤器
- R10. 有界回溯：最后 N 个已解决线程（从"轮次"简化——参见关键技术决策）

## 范围边界

- 无持久状态文件或 `.context/` 存储
- 不更改数量门控阈值或空间分组规则
- 不更改标准（非聚类）线程处理
- 无新脚本——扩展现有的 `get-pr-comments` 脚本

## 上下文与研究

### 相关代码与模式

- `plugins/compound-engineering/skills/resolve-pr-feedback/SKILL.md` —— skill 编排，第 1-9 步
- `plugins/compound-engineering/skills/resolve-pr-feedback/scripts/get-pr-comments` —— GraphQL 查询 + jq 过滤器；查询中已获取已解决线程，但在 jq 中丢弃（`isResolved == false`）
- `plugins/compound-engineering/agents/workflow/pr-comment-resolver.md` —— 带标准和聚类模式的解析器智能体

### 机构经验

- **脚本优先架构**（`docs/solutions/skill-design/script-first-skill-architecture.md`）：分类和过滤逻辑必须位于脚本中，而非 SKILL.md 指令中。脚本应输出预计算的分析，使模型接收结构化决策而非原始数据。节省 60-75% 的 token。
- **显式状态机**（`docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md`）：将跨调用门控建模为带有显式结果的决策表，而非散文条件句。
- **传递路径，而非内容**（`docs/solutions/skill-design/pass-paths-not-content-to-subagents-2026-03-26.md`）：`<prior-resolutions>` 元素应包含元数据（线程 ID、类别、文件路径、时间戳），而非完整评论正文。解析器按需读取完整内容。
- **状态门控解决**（`docs/solutions/workflow/todo-status-lifecycle.md`）：先前已解决的线程必须在分派边界强制执行——它们参与聚类，但永远不会被单独分派。

## 关键技术决策

- **jq 过滤器变更，而非 GraphQL 变更**：现有查询获取所有线程，包括已解决的。`isResolved == false` 过滤器在 jq 中。扩展此过滤器会将已解决线程添加到输出中，零 API 成本。（参见 origin：R9）
- **任何已解决线程都是先前的解决——无需作者匹配**：brainstorm 最初要求检测 skill 自己的先前回复。计划简化了这一点：PR 上的任何已解决线程都是先前审查轮次的证据。这消除了 `gh api user` 调用、`author.login` 匹配、回复模式检测和 `set -e` 错误处理复杂性。多轮审查就是信号，无论谁解决了线程。
- **N 限制总的已解决线程数，而非"轮次"**：brainstorm 将"轮次"定义为单次调用中解决的一组线程，这需要在 jq 中进行脆弱的基于时间戳的聚类。计划简化为：取最后 N 个已解决线程（按最新评论的 `createdAt`）。这是一个简单的 jq 排序 + 限制。N=10 是起始值（覆盖典型的 PR 历史而不产生过多数据）。连续的审查自然围绕变更代码聚类，因此线程级限制已足够。
- **无空间重叠检查**：brainstorm 的 R11 指定了在完全聚类之前进行轻量级重叠检查。计划放弃了这一点：连续审查几乎总是在相同的代码区域聚类，因此重叠检查几乎总是通过。它防止的成本（用约 10 个已解决线程 + 1-2 个新线程进行聚类）很小。跳过它使编排更简单。
- **脚本计算跨调用包络**：按照脚本优先经验，脚本输出一个 `cross_invocation` 对象，包含 `signal`（布尔值）和 `resolved_threads`（数组）。SKILL.md 接收预计算的分析。

## 开放问题

### 规划中已解决

- **如何检测先前的解决**：任何已解决线程 = 先前的解决。无作者匹配，无回复模式匹配，无用户 API 调用。已解决线程与脚本输出中的新线程一起存在。
- **如何限制回溯**：最后 N=10 个按最新评论时间戳排序的已解决线程。简单的 jq 排序 + 切片。
- **是否先检查空间重叠**：否。连续审查自然围绕变更代码聚类。重叠检查增加了编排复杂性，而 token 节省微乎其微。

### 推迟到实现阶段

- **N 的最优值**：从 10 开始。如果具有大量已解决线程历史的 PR 出现性能问题，则减少。如果遗漏模式，则增加。

---

## 高层技术设计

> *这说明了预期方法，是供审查的方向性指导，而非实现规范。实现智能体应将其视为上下文，而非需要复现的代码。*

```
┌──────────────────────────────────────────────────────┐
│  get-pr-comments 脚本（数据层）                      │
│                                                      │
│  GraphQL 查询（不变）                                │
│       │                                              │
│       ▼                                              │
│  jq 过滤器（扩展）                                   │
│       │                                              │
│       ├── review_threads: [未解决，与之前相同]       │
│       ├── pr_comments: [与之前相同]                  │
│       ├── review_bodies: [与之前相同]                │
│       └── cross_invocation:                          │
│             signal: true/false                       │
│             resolved_threads: [                      │
│               { thread_id, path, line,               │
│                 first_comment_body, last_comment_at }│
│               ...最后 N 个按最近时间                 │
│             ]                                        │
└──────────────────────────────────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────────┐
│  SKILL.md（编排层）                                  │
│                                                      │
│  第 1 步：获取（调用修改后的脚本）                   │
│                                                      │
│  第 2 步：分类（与之前相同）                         │
│                                                      │
│  第 3 步：聚类门控（已更改）                         │
│    ┌────────────────────────────────────────────┐    │
│    │ 数量（3+）？─── YES ──> 完整聚类          │    │
│    │      │                                     │    │
│    │      NO                                    │    │
│    │      │                                     │    │
│    │ cross_invocation.signal? ─ NO ──> 跳过    │    │
│    │      │                                     │    │
│    │     YES                                    │    │
│    │      │                                     │    │
│    │ 完整聚类（新线程 + 已解决线程）             │    │
│    └────────────────────────────────────────────┘    │
│                                                      │
│  第 5 步：分派                                       │
│    - 已解决线程：仅聚类输入                           │
│    - 新线程：聚类或单独                               │
│                                                      │
│  第 8 步：验证循环（简化）                            │
│    - 移除旧的验证循环重新进入逻辑                     │
│    - 下次运行依赖跨调用信号                           │
└──────────────────────────────────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────────┐
│  pr-comment-resolver 智能体（聚类模式）              │
│                                                      │
│  接收带 <prior-resolutions> 的 <cluster-brief>       │
│                                                      │
│  三种模式评估：                                      │
│    1. 权宜之计：整体重做先前的修复                   │
│    2. 正确但不完整：保留修复，                       │
│       调查兄弟代码                                   │
│    3. 健全且独立：仅上下文                           │
└──────────────────────────────────────────────────────┘
```

## 实现单元

- [x] **单元 1：扩展 `get-pr-comments` 脚本**

**目标：** 扩展 jq 过滤器以包含已解决线程，并输出与现有数据并排的跨调用包络。

**需求：** R1、R2、R9、R10

**依赖：** 无

**文件：**
- 修改：`plugins/compound-engineering/skills/resolve-pr-feedback/scripts/get-pr-comments`

**方法：**
- 拓宽 jq 过滤器：保留现有的 `review_threads` 数组（未解决、非过时，与之前相同）。添加对已解决线程（`isResolved == true`）的新选择，按最新评论 `createdAt` 排序，限制为最后 N=10 个。
- 输出现有的三个键（`review_threads`、`pr_comments`、`review_bodies`）不变，加上一个新的 `cross_invocation` 对象，包含：`signal`（布尔值——当已解决线程和未解决审查线程同时存在时为 true），和 `resolved_threads`（对象数组，包含 `thread_id`、`path`、`line`、`first_comment_body`、`last_comment_at`）。
- 无 `gh api user` 调用。无作者匹配。无回复模式检测。信号很简单：已解决线程存在 AND 新线程存在。

**遵循的模式：**
- `get-pr-comments` 中现有的 jq 流水线——扩展 `$pr` 提取，不要重构它
- 将所有逻辑保留在 jq 中

**测试场景：**
- 正常路径：2 个已解决线程 + 1 个新线程的 PR -> `cross_invocation.signal: true`，`resolved_threads` 有 2 个条目，`review_threads` 有 1 个
- 正常路径：没有已解决线程的 PR -> `cross_invocation.signal: false`，`resolved_threads` 为空
- 正常路径：有已解决线程但没有未解决线程的 PR -> `cross_invocation.signal: false`（没有新的可聚类）
- 边界情况：20 个已解决线程的 PR -> 仅包含最后 10 个（按最近时间）
- 边界情况：有已解决线程但所有未解决线程都过时的 PR -> `review_threads` 为空，signal 为 false

**验证：**
- 针对具有已知已解决线程的测试 PR 运行并验证输出 JSON 形状
- 现有的 `review_threads`、`pr_comments`、`review_bodies` 输出与当前行为相同

---

- [x] **单元 2：更新 SKILL.md 编排**

**目标：** 用跨调用信号替换验证循环重新进入门控，更新聚类简报格式，在分派边界强制执行已解决线程，并简化验证循环。

**需求：** R1、R2、R3、R4、R5、R7、R8

**依赖：** 单元 1（脚本必须输出跨调用包络）

**文件：**
- 修改：`plugins/compound-engineering/skills/resolve-pr-feedback/SKILL.md`

**方法：**

*第 1 步（获取）*：无变化——脚本现在自动返回跨调用包络。

*第 2 步（分类）*：无变化。分类在未解决线程中区分新线程与已处理线程。来自 `cross_invocation` 的已解决线程不是分类对象——它们是聚类的单独输入。

*第 3 步（聚类分析）*：替换门控表：

| 门控信号 | 检查 |
|---|---|
| **数量** | 来自分类的 3+ 个新项 |
| **跨调用** | `cross_invocation.signal == true` |

当跨调用门控触发时：将来自 `cross_invocation.resolved_threads` 的已解决线程与新线程一起纳入类别分配和空间分组。已解决线程获得 `previously_resolved` 标记。

更新聚类简报 XML 以包含 `<prior-resolutions>`：
```xml
<cluster-brief>
  <theme>[concern category]</theme>
  <area>[common directory path]</area>
  <files>[comma-separated file paths]</files>
  <threads>[comma-separated thread/comment IDs]</threads>
  <hypothesis>[one sentence]</hypothesis>
  <prior-resolutions>
    <thread id="PRRT_..." path="..." category="..."/>
  </prior-resolutions>
</cluster-brief>
```

移除 `<just-fixed-files>` 元素——已被 `<prior-resolutions>` 取代。

*第 5 步（分派）*：添加分派边界规则：已解决线程参与聚类并出现在聚类简报中，但**永不**被单独分派。只有新线程获得单独或聚类分派。

*第 8 步（验证）*：简化。移除"记录修改了哪些文件和解决了哪些类别"以及验证循环重新进入语言。如果 2 次修复-验证循环后仍有新线程，升级。跨调用信号处理跨会话的重新进入；会话内重新进入有效，因为本会话的回复使线程在重新获取时变为已解决。

**遵循的模式：**
- 第 3 步中现有的门控表格式
- 现有的聚类简报 XML 结构
- 第 5 步中现有的分派边界逻辑

**测试场景：**
- 正常路径：1 个新线程 + 跨调用信号 -> 聚类分析运行，包含已解决线程
- 正常路径：3 个新线程 + 无跨调用信号 -> 数量门控触发，无已解决线程
- 正常路径：1 个新线程 + 无跨调用信号 -> 两个门控都跳过，无聚类
- 边界情况：跨调用聚类含 1 个新线程 + 2 个已解决 -> 简报包含全部 3 个，分派仅处理新线程（加上解析器识别的兄弟节点）
- 边界情况：聚类中的已解决线程 -> 在简报中提供上下文，**不**单独分派
- 集成：验证循环在会话修复后重新获取，本周期中已解决的线程出现在 `cross_invocation` 中

**验证：**
- 第 3 步中的门控表恰好有两行（数量、跨调用）
- 不再引用 "verify-loop re-entry"
- `<just-fixed-files>` 从聚类简报文档中移除
- 第 5 步有"已解决线程仅用于聚类"规则
- 第 8 步不再跟踪文件/类别或将重新进入作为门控信号引用

---

- [x] **单元 3：更新 pr-comment-resolver 智能体以支持跨调用聚类**

**目标：** 在聚类模式中添加对 `<prior-resolutions>` 元素的处理，并为跨调用聚类实现三种模式评估。

**需求：** R6、R7

**依赖：** 单元 2（SKILL.md 必须发送新的聚类简报格式）

**文件：**
- 修改：`plugins/compound-engineering/agents/workflow/pr-comment-resolver.md`

**方法：**

更新聚类模式工作流部分：

第 1 步（解析聚类简报）：将 `<prior-resolutions>` 添加到解析元素中。

第 3 步（评估根本原因）：当存在 `<prior-resolutions>` 时，从两种模式（系统性 vs 巧合）扩展为三种：

- **权宜之计修复** —— 先前的修复处理了症状，而非根本原因。方法：重新检查先前的修复位置，实施整体修复。
- **正确但不完整** —— 先前的修复对其文件来说是正确的，但重复模式可能存在于未触及的兄弟代码中。这是价值最高的模式。方法：保留先前的修复，修复新线程，主动调查同一目录/模块中的文件是否存在相同模式。在聚类评估中报告发现。
- **健全且独立** —— 先前的修复足够，新线程是真正无关的。方法：单独修复，仅将先前上下文用于感知。

添加一个展示"正确但不完整"模式的跨调用示例。

更新 `cluster_assessment` 返回以包含应用了哪种模式，以及对于"正确但不完整"模式，调查了哪些额外文件。

**遵循的模式：**
- 现有的聚类模式工作流结构
- `<examples>` 中现有的示例格式
- 现有的 `cluster_assessment` 返回结构

**测试场景：**
- 正常路径：带 `<prior-resolutions>` 的聚类，模式延伸到未触及代码 -> "correct but incomplete"，调查兄弟节点
- 正常路径：带 `<prior-resolutions>` 的聚类，先前的修复很浅 -> "band-aid"，整体修复
- 正常路径：带 `<prior-resolutions>` 的聚类，新线程无关 -> "sound and independent"
- 正常路径：不带 `<prior-resolutions>` 的聚类 -> 现有的两种模式评估，行为不变
- 边界情况：`<prior-resolutions>` 存在但为空 -> 回退到现有行为

**验证：**
- 聚类模式工作流提到所有三种评估模式
- `<prior-resolutions>` 被列为解析元素
- 新示例演示了"correct but incomplete"模式
- `cluster_assessment` 格式为所有三种模式做了文档说明
- 对 `<just-fixed-files>` 的引用已移除（被 `<prior-resolutions>` 取代）
- 现有的标准模式和非先前聚类模式不变

## 系统级影响

- **交互图：** `get-pr-comments` 由 SKILL.md 第 1 步和第 8 步（验证）调用。两个调用方现在接收 `cross_invocation` 包络。第 8 步的重新获取会获取本会话的回复作为已解决线程。
- **错误传播：** 无新的外部调用可能失败。唯一的变更是 jq 过滤器的扩展——如果 GraphQL 响应中缺少已解决线程，`cross_invocation.signal` 为 false（优雅降级）。
- **API 表面对等性：** 脚本的现有三个输出键不变。不读取 `cross_invocation` 的调用方不受影响。
- **不变量：** 目标模式不受影响。数量门控阈值、空间分组规则和单独分派逻辑不变。

## 风险与依赖

| 风险 | 缓解措施 |
|------|----------|
| 手动（非 skill）解决的已解决线程被包含为先前解决 | 可接受——任何已解决线程都是先前审查关注的证据。如果是手动解决而没有修复，与之聚类可能产生"健全且独立"的评估，这是正确的结果 |
| 50+ 评论的已解决线程触及分页限制 | 现有查询获取 `comments(first: 50)`。`last_comment_at` 时间戳来自获取到的评论——优雅降级 |
| "正确但不完整"模式导致解析器触及审查线程中未包含的文件 | 受聚类的 `<area>`（目录路径）限制。解析器在聚类模式下已经广泛阅读 |
| 会话内验证循环依赖 GitHub API 快速反映已解决状态 | GitHub 的 GraphQL 是最终一致的。如果刚刚解决的线程尚未传播，跨调用信号不会在该线程的重新获取上触发——它将在下次调用中被捕获。可接受的降级 |

## 来源与参考

- **起源文档：** [docs/brainstorms/2026-04-01-cross-invocation-cluster-analysis-requirements.md](docs/brainstorms/2026-04-01-cross-invocation-cluster-analysis-requirements.md)
- 相关 skill：`plugins/compound-engineering/skills/resolve-pr-feedback/SKILL.md`
- 相关智能体：`plugins/compound-engineering/agents/workflow/pr-comment-resolver.md`
- 相关脚本：`plugins/compound-engineering/skills/resolve-pr-feedback/scripts/get-pr-comments`
- 经验：`docs/solutions/skill-design/script-first-skill-architecture.md`、`docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md`
