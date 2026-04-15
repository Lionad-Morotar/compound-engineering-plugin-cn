---
title: "feat(ce-work): 通过提取后期序列参考文件减少 token 使用"
type: feat
status: completed
date: 2026-04-09
---

# feat(ce-work): 通过提取后期序列参考文件减少 token 使用

## 概述

将“条件性和后期序列提取”模式（在 PR #489 中为 ce:plan 建立）应用到 ce:work 和 ce:work-beta。这两个 skill 在整个 Phase 2 执行循环中携带 Phase 3/4 的发布内容，却从未使用。将这些后期序列内容提取为按需参考文件，可以消除这种复合的上下文成本。

## 问题框架

ce:work 会话是插件中运行时间最长的 skill — 一次典型的执行会话在 Phase 0-4 中涉及 20-60+ 次工具调用。Phase 3（质量检查）和 Phase 4（发布）内容，加上重复的 Quality Checklist 和 Code Review Tiers 摘要部分，在整个 Phase 2 执行循环中一直存在于上下文中，直到最后才被使用。这使得 token 成本与消息数量成比例地复合增长。

ce:work-beta 已将其 Codex 委托工作流提取到 `references/codex-delegation-workflow.md`（315 行），但其 Phase 3/4 内容与稳定版存在相同的后期序列问题。两个变体都受益于同样的提取。

## 需求追溯

- R1. 将 ce:work 的后期序列块（Phase 3 + Phase 4 + Quality Checklist + Code Review Tiers）提取到按需参考文件中
- R2. 为 ce:work-beta 提取相同的后期序列块
- R3. 按照 AGENTS.md “条件性和后期序列提取”规则，用 1-3 行的桩替换提取的块
- R4. 更新契约测试，在断言迁移后从参考文件中读取

## 范围边界

- 不改变任何行为内容 — 纯粹为 token 效率进行重构
- 不提取 Phase 0、Phase 1 或 Phase 2 内容（在核心执行循环期间需要）
- 不提取 Key Principles 或 Common Pitfalls（篇幅较小、全程使用的通用指导）
- 不提取 ce:work-beta 的 Argument Parsing 或 Codex Delegation Mode 部分（已提前处理或需要）
- Beta 与稳定版处于独立的演进轨道上 — 提取遵循相同模式，但文件相互独立，不共享

## 背景与研究

### 相关代码与模式

- `plugins/compound-engineering/skills/ce-plan/SKILL.md` — 已建立的提取模式及桩语法
- `plugins/compound-engineering/skills/ce-plan/references/plan-handoff.md` — 后期序列提取示例
- `plugins/compound-engineering/skills/ce-brainstorm/references/handoff.md` — 另一个后期序列提取（ce:brainstorm 已完成）
- `plugins/compound-engineering/skills/ce-work-beta/references/codex-delegation-workflow.md` — beta 已对其条件委托工作流使用提取
- `tests/pipeline-review-contract.test.ts` — ce:work（第 9-98 行）和 ce:work-beta（第 100-219 行）的现有契约测试
- `plugins/compound-engineering/AGENTS.md` — “条件性和后期序列提取”规则

### 机构经验

- PR #489 验证了提取 ce:plan 的约 36% 可在每次会话中节省约 130,000-167,000 上下文 token，且零次过早读取参考文件
- ce:brainstorm 已应用相同模式（Phase 3/4 提取到 `references/requirements-capture.md` 和 `references/handoff.md`）

## 关键技术决策

- **将 Phase 3 + Phase 4 + Quality Checklist + Code Review Tiers 打包到一个参考文件中**：这些都在工作流的同一点使用（所有 Phase 2 任务完成后）。Quality Checklist 是“Before creating PR”，Code Review Tiers 重复了 Phase 3 Step 2 — 它们属于同一工作流阶段。一个文件比四个更简单。这与 ce:brainstorm 用于其后期序列内容的打包策略一致。
- **将 Key Principles、Common Pitfalls 保留在 SKILL.md 中**：它们篇幅较小（合计约 40 行），并在整个执行过程中提供行为护栏。提取它们节省有限，且可能损害执行质量。
- **稳定版和 beta 使用独立的参考文件**：根据 AGENTS.md 的 skill 自包含规则，每个 skill 的 references 目录是其独立单元。Beta 已有一个包含 `codex-delegation-workflow.md` 的 `references/` 目录；shipping workflow 文件放在其旁边。稳定版全新创建其 `references/` 目录。

## 实现单元

- [x] **单元 1：为 ce:work 创建 `references/shipping-workflow.md`**

**目标：** 将 Phase 3（Quality Check）、Phase 4（Ship It）、Quality Checklist 和 Code Review Tiers 提取到稳定 skill 的单个参考文件中。

**需求：** R1、R3

**依赖：** 无

**文件：**
- 创建：`plugins/compound-engineering/skills/ce-work/references/shipping-workflow.md`
- 修改：`plugins/compound-engineering/skills/ce-work/SKILL.md`

**方法：**
- 将 Phase 3（第 271-315 行）、Phase 4（第 317-374 行）、Quality Checklist（第 408-423 行）和 Code Review Tiers（第 425-435 行）移入新参考文件
- 添加头部注释：“This file contains the shipping workflow (Phase 3-4). Load it only when all Phase 2 tasks are complete and execution transitions to quality check.”
- 在 SKILL.md 中用 2 行桩替换 Phase 3 + Phase 4，说明条件及反引号路径引用
- 删除 SKILL.md 底部独立的 Quality Checklist 和 Code Review Tiers 部分（它们已整合到参考文件中）

**遵循模式：**
- `plugins/compound-engineering/skills/ce-plan/references/plan-handoff.md` — 后期序列提取，带头部注释和桩模式
- `plugins/compound-engineering/skills/ce-brainstorm/references/handoff.md` — brainstorm 发布阶段的相同模式

**测试场景：**
- 正常路径：SKILL.md 桩包含到 `references/shipping-workflow.md` 的反引号路径，并说明加载条件
- 正常路径：参考文件包含 Phase 3（quality checks、code review、final validation、operational validation plan）和 Phase 4（screenshots、commit/PR、plan status update、notify user）以及 quality checklist 和 code review tiers
- 边界情况：SKILL.md 不包含 `gh pr create` — 第 35 行的现有契约测试继续通过，因为该字符串从未在 ce:work SKILL.md 中

**验证：**
- SKILL.md 行数减少约 130 行（445 -> ~315）
- 参考文件包含所有 Phase 3、Phase 4、Quality Checklist 和 Code Review Tiers 内容
- SKILL.md 桩清楚说明何时加载该参考文件

---

- [x] **单元 2：为 ce:work-beta 创建 `references/shipping-workflow.md`**

**目标：** 将相同的后期序列发布内容从 ce:work-beta 提取到其已存在的 references 目录中，与现有 `codex-delegation-workflow.md` 并列。

**需求：** R2、R3

**依赖：** 无（可与单元 1 并行运行）

**文件：**
- 创建：`plugins/compound-engineering/skills/ce-work-beta/references/shipping-workflow.md`
- 修改：`plugins/compound-engineering/skills/ce-work-beta/SKILL.md`

**方法：**
- 将 Phase 3（第 336-381 行）、Phase 4（第 382-438 行）、Quality Checklist（第 481-496 行）和 Code Review Tiers（第 498-508 行）移入新参考文件
- 与单元 1 相同的头部注释模式
- 用相同的 2 行桩模式替换
- 删除独立的 Quality Checklist 和 Code Review Tiers 部分
- Beta 有一个额外的 Phase 2 子部分（第 322-328 行的 "Frontend Design Guidance"）保留在 SKILL.md 中，因为执行期间会用到
- Codex Delegation Mode 桩（第 442-444 行）保持不变 — 它是独立的提取

**同步决策：** 将提取传播到 beta — 这是一种结构优化，同样适用于两个变体。Shipping workflow 内容在稳定版和 beta 之间是相同的。

**遵循模式：**
- 稳定版变体的单元 1 输出
- Beta 现有的 `codex-delegation-workflow.md` 提取作为先例

**测试场景：**
- 正常路径：beta SKILL.md 桩包含到 `references/shipping-workflow.md` 的反引号路径
- 正常路径：beta 参考文件包含与稳定版参考文件相同的 Phase 3/4 内容
- 边界情况：现有 `codex-delegation-workflow.md` 参考文件未改动

**验证：**
- Beta SKILL.md 行数减少约 130 行（518 -> ~388）
- Beta `references/` 目录现在同时包含 `codex-delegation-workflow.md` 和 `shipping-workflow.md`

---

- [x] **单元 3：更新契约测试**

**目标：** 更新现有契约测试，在内容迁移后从参考文件中读取断言，并添加桩指针测试。

**需求：** R4

**依赖：** 单元 1、单元 2

**文件：**
- 修改：`tests/pipeline-review-contract.test.ts`

**方法：**

需要重构的测试（部分断言移到参考文件，负面断言可能保留在 SKILL.md 上）：
- “requires code review before shipping”（第 10 行）— 正面断言（`"2. **Code Review**"`、tier 名称、`ce:review`、`mode:autofix`、quality checklist review 行）从 `references/shipping-workflow.md` 读取；负面断言（`not.toContain("Consider Code Review")`、`not.toContain("Code Review** (Optional)")`）保留在 SKILL.md 上读取以确认提取完整
- “delegates commit and PR to dedicated skills”（第 28 行）— 正面断言（`git-commit-push-pr`、`git-commit`）从 `references/shipping-workflow.md` 读取；负面断言（`not.toContain("gh pr create")`）保留在 SKILL.md 上读取
- “ce:work-beta mirrors review and commit delegation”（第 39 行）— 相同的双读模式，从 beta 的参考文件和 beta 的 SKILL.md 读取
- “quality checklist says Testing addressed”（第 66 行）— 正面断言（`"Testing addressed"`）从 `references/shipping-workflow.md` 读取；负面断言（`not.toContain("Tests pass...")`）保留在 SKILL.md 上读取
- “ce:work-beta mirrors testing deliberation and checklist changes”（第 77 行）— testing deliberation 保留在 beta SKILL.md 上读取；checklist 断言从 beta 参考文件读取

保持不变的测试（内容未提取）：
- “includes per-task testing deliberation in execution loop”（第 52 行）— Phase 2 内容，保留在 SKILL.md 中
- “ce:work remains the stable non-delegating surface”（第 91 行）— 检查 SKILL.md 中不存在委托内容
- 所有 ce:work-beta 委托契约测试（第 100-219 行）— 检查 SKILL.md 桩和委托参考

新增测试：
- 桩指针测试：SKILL.md 包含反引号路径 `references/shipping-workflow.md`（稳定版和 beta 均要）
- 负面测试：SKILL.md 不直接包含 `"2. **Code Review**"`（确认提取，非重复）

**遵循模式：**
- `tests/pipeline-review-contract.test.ts` 第 283-289 行 — PR #489 的桩指针测试模式（`"SKILL.md stub points to plan-handoff reference"`）

**测试场景：**
- 正常路径：所有现有的 ce:work 和 ce:work-beta 契约测试在更新文件路径后通过
- 正常路径：新的桩指针测试验证两个 SKILL.md 文件都引用 `shipping-workflow.md`
- 边界情况：检查 Phase 2 内容（testing deliberation、delegation routing）的测试仍不变地从 SKILL.md 读取

**验证：**
- `bun test tests/pipeline-review-contract.test.ts` 通过
- 没有契约测试从 SKILL.md 读取已迁移到参考文件的内容

## 系统级影响

- **交互图：** 无行为变更 — 内容是重构的，不是修改的。智能体读取相同的指令，只是从参考文件而非内联读取。
- **错误传播：** 如果运行时参考文件读取失败，智能体将缺少发布指令。风险较低，因为文件读取可靠，且文件与 skill 目录同处一地。
- **API 表面一致性：** 稳定版和 beta 都获得相同的提取。Beta 现有的 Codex 委托参考文件未改动。
- **集成覆盖：** `tests/pipeline-review-contract.test.ts` 中的契约测试是主要集成表面。
- **不变量：** Phase 0-2 的执行行为、子智能体调度、测试发现以及所有其他执行时内容保持内联且不变。

## 风险与依赖

| 风险 | 缓解措施 |
|------|------------|
| 如果文件路径改变，契约测试会中断 | 单元 3 明确更新所有受影响的测试 |
| 智能体未能在正确时间加载参考文件 | 桩措辞遵循 PR #489 和 ce:brainstorm 的验证模式 |
| Beta 特定内容被意外丢弃 | 单元 2 仅提取与稳定版相同的 Phase 3/4 内容；委托桩/参考文件未改动 |

## Token 节省估算

| Skill | 提取内容 | 行数 | 估算 token | 加载时机 |
|---|---|---|---|---|
| ce:work | `references/shipping-workflow.md` | ~130 | ~2,200 | 所有 Phase 2 任务完成后 |
| ce:work-beta | `references/shipping-workflow.md` | ~130 | ~2,200 | 所有 Phase 2 任务完成后 |

**ce:work 减少：** 445 行（~6,500 token）-> ~315 行（~4,600 token）— **减少约 29%**

**ce:work-beta 减少：** 518 行（~7,600 token）-> ~388 行（~5,700 token）— **减少约 25%**

**每次会话节省（每个 skill）：** 对于典型的 40 条消息执行会话：
- Shipping workflow：~2,200 token x 需要它之前的约 32 条消息 = **每次会话约 70,400 上下文 token**

## 来源与参考

- 相关 PR：#489（ce:plan 提取 — 建立了模式）
- 相关代码：`plugins/compound-engineering/AGENTS.md`（提取规则）
- 先例：ce:brainstorm 已将其 Phase 3/4 内容应用此模式
