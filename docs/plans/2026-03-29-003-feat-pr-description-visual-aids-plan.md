---
title: "feat(git-commit-push-pr): 为 PR 描述添加条件性视觉辅助"
type: feat
status: completed
date: 2026-03-29
---

# feat(git-commit-push-pr): 为 PR 描述添加条件性视觉辅助

## 概述

为 git-commit-push-pr 的第 6 步添加视觉沟通指导，以便在变更足够复杂时，PR 描述可以包含 mermaid 图表、ASCII 艺术或对比表格。遵循与 ce:brainstorm (#437) 和 ce:plan (#440) 中已使用的内容模式条件化方法相同的方法，针对 PR 描述这一审阅者快速浏览而非深入研究的场景进行了适配。

## 问题框架

涉及架构变更、用户流程修改或多组件交互的复杂 PR 目前只能获得纯文本描述。即使当 PR 是根据包含视觉辅助的计划构建时，这些视觉元素也不会传递到 PR 描述中。审阅者必须仅从文字中重建心理模型。

PR #442 展示了这一点：一个跨目标变更，包含一个 6 行决策矩阵（它确实作为 markdown 表格包含了），以及多组件交互模式。但对于涉及工作流变更、数据流修改或组件架构调整的 PR，描述没有包含流程图或交互图的指导，而这些图将显著提高审阅者的理解。

差距在于：ce:brainstorm 和 ce:plan 现在都能够在内容需要时生成视觉辅助，但下游的 PR 描述——审阅者实际首先看到的产物——没有等效的指导。

## 需求追溯

- R1. skill 包含关于视觉辅助何时能真正改善 PR 描述的指导
- R2. 视觉辅助以内容模式为条件（PR 改变了什么），而非仅基于 PR 大小——一个改变复杂工作流的小 PR 可能需要图表；一个大的机械重构可能不需要
- R3. 触发门槛高于 ce:brainstorm 或 ce:plan——PR 描述是供审阅者扫描的，而非深入研究的
- R4. 三种视觉辅助类型：mermaid 流程/交互图、ASCII 注释流程和 markdown 表格（表格已部分被现有的"数据用 Markdown 表格"写作原则覆盖）
- R5. 在生成的 PR 描述中，视觉辅助内嵌在相关位置，而非放在单独的部分
- R6. 现有的第 6 步结构、大小表、写作原则和状态机流程保持不变

## 范围边界

- 不是为每个 PR 都添加视觉辅助——指导是有条件的，带有明确的跳过标准
- 不更改大小表或第 6 步的其他子部分
- 不触碰第 1-5 步或第 7-8 步（状态机结构必须按机构经验保留）
- 不添加计划/brainstorm 文档提取——这是关于 PR diff 的，而非上游产物

## 上下文与研究

### 相关代码与模式

- `plugins/compound-engineering/skills/git-commit-push-pr/SKILL.md` —— 待修改的 skill；第 6 步跨越第 187-333 行，包含子部分：检测基础分支、收集分支范围、变更大小、写作原则、编号与引用、Compound Engineering 徽章
- `plugins/compound-engineering/skills/ce-brainstorm/SKILL.md`（第 223-249 行）—— 视觉沟通模式："何时包含 / 何时跳过"表格、格式选择、文字为主规则
- `plugins/compound-engineering/skills/ce-plan/SKILL.md`（第 581-612 行）—— 计划可读性视觉辅助，遵循相同的结构模式，并与第 3.4 节区分
- 现有的"数据用 Markdown 表格"写作原则（第 280 行）—— 已覆盖一种视觉媒介（性能数据和权衡对比的表格）；新指导扩展到 mermaid 和 ASCII

### 机构经验

- git-commit-push-pr skill 被构建为带有显式转换检查的状态机。变更必须严格附加到 PR 正文组合阶段——不要改变或重新排序 git 状态检查（参见 `docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md`）
- GitHub 自 2022 年起原生支持在 PR 描述中渲染 mermaid 代码块
- docs/solutions/ 中没有关于 mermaid 陷阱或图表生成失败的现有经验
- 文字为主是 brainstorm 和 document-review skills 中已确立的不变量

## 关键技术决策

- **插入点：在写作原则之后（第 290 行之后）、编号与引用之前（第 292 行之前）新增 `#### Visual communication` 子部分**：这扩展了写作指导而非大小逻辑。大小表决定描述的*深度*；视觉辅助关乎*媒介*。放在这里保留了流程：确定描述大小 -> 按照原则写作 -> 在需要时添加视觉辅助 -> 处理编号 -> 添加徽章。

- **高于同级 skill 的触发门槛**：PR 描述是一个扫描面，而非研究面。ce:brainstorm 在"多步骤用户工作流"时触发，ce:plan 在"4+ 个具有非线性依赖的单元"时触发。PR 触发应反映*没有视觉辅助会让审阅者的工作更难*的情况——涉及 3+ 个交互组件的架构变更、具有非明显流程的工作流/流水线变更、状态或模式变更。"何时跳过"列表应明确强化小/简单变更（已由大小表处理）从不获得图表。

- **扩展现有的"数据用 Markdown 表格"原则**：第 280 行的现有要点覆盖了性能数据和权衡的表格。新的 Visual communication 子部分在其自身的格式选择列表中纳入表格格式指导（与同级 skill 的自包含模式一致），并将覆盖范围扩展到 mermaid 流程图和 ASCII 交互图。现有的要点保持不变。

- **自包含的格式选择，与同级 skill 一致**：skill 不能相互引用指导。用适合 PR 的调整重述格式框架（默认 mermaid 使用 TB 方向，注释流程用 ASCII，对比用 markdown 表格）。让图表比 plan/brainstorm 更小——PR 描述中典型 5-10 个节点，真正复杂的变更最多 15 个。

## 开放问题

### 规划中已解决

- **描述更新工作流（DU-3）是否也应该获得视觉辅助指导？** 是的。DU-3 说"按照第 6 步中的写作原则撰写新描述。"由于视觉沟通指导是第 6 步写作指导的一部分，DU-3 通过现有引用自动继承它。无需单独添加。
- **是否应该从计划/brainstorm 视觉辅助中提取到 PR 描述中？** 否。PR 描述应该从分支 diff 推导，而非从上游产物推导。如果 diff 显示工作流变更，PR 描述应该基于 diff 揭示的内容来绘制工作流图。

### 推迟到实现阶段

- Mermaid 节点数阈值从典型 5-10 开始，真正复杂的变更最多 15 个（按关键技术决策）。这些是起始值——监控初始输出并在图表过于稀疏或过于密集时调整

## 实现单元

- [x] **单元 1：向第 6 步添加视觉沟通子部分**

**目标：** 按照已确立的"何时包含 / 何时跳过"模式，向第 6 步添加一个 `#### Visual communication` 子部分，包含有条件包含指导。

**需求：** R1、R2、R3、R4、R5、R6

**依赖：** 无

**文件：**
- 修改：`plugins/compound-engineering/skills/git-commit-push-pr/SKILL.md`

**方法：**
- 在 Writing principles 部分之后（第 290 行之后）和 Numbering and references 之前（第 292 行之前）插入新子部分
- 使用与 ce:brainstorm 和 ce:plan 相同的结构模板：开场条件原则、"何时包含"表格、"何时跳过"列表、格式选择指导、文字为主规则、验证指令
- 针对 PR 特定的内容模式调整触发条件：涉及 3+ 个组件的架构变更、工作流/流水线变更、状态/模式引入、具有实体关系的数据模型变更
- 针对 PR 扫描上下文校准：更高的包含门槛、更小的图表（典型 5-10 个节点）、明确跳过小/简单变更
- 引用现有的"数据用 Markdown 表格"写作原则来指导表格，而非重复

**遵循的模式：**
- `plugins/compound-engineering/skills/ce-brainstorm/SKILL.md` 第 223-249 行（视觉沟通部分结构）
- `plugins/compound-engineering/skills/ce-plan/SKILL.md` 第 581-612 行（计划可读性视觉辅助）

**测试场景：**
- 正常路径：新子部分是语法有效的 markdown，标题级别（`####`）与第 6 步中的同级子部分匹配
- 正常路径："何时包含"表格具有适合 PR 的触发条件（不是从 brainstorm/plan 复制粘贴的）
- 正常路径："何时跳过"列表明确覆盖小/简单变更以强化大小表
- 边界情况：第 280 行现有的"数据用 Markdown 表格"写作原则保持不变
- 集成：DU-3 通过其现有的"遵循第 6 步中的写作原则"引用自动继承新指导，无需对 DU-3 部分做任何更改

**验证：**
- SKILL.md 文件在 Writing principles 和 Numbering and references 之间有一个新的 `#### Visual communication` 子部分
- 该子部分遵循与 ce:brainstorm 第 223-249 行相同的结构模式（条件原则、何时包含表格、何时跳过列表、格式选择、验证）
- 触发条件针对 PR 描述校准（门槛高于 plan/brainstorm）
- 第 6 步的描述写作指导区域之外没有变更
- `bun test` 通过（如果存在针对此 skill 的 frontmatter 或结构测试）

## 系统级影响

- **交互图：** 描述更新工作流（DU-3）引用第 6 步的写作原则并自动继承新指导。没有其他 skill 引用 git-commit-push-pr 的内部指导。
- **不变量：** 第 1-5 步（git 状态机）、第 7 步（PR 创建/更新）、第 8 步（报告）未被触碰。第 6 步内的大小表、编号/引用和徽章部分未被修改。

## 风险与依赖

| 风险 | 缓解措施 |
|------|----------|
| 视觉辅助触发过于频繁，使简单 PR 描述臃肿 | 高于同级 skill 的触发门槛 + 明确跳过小/简单变更 + 第 6 步中已有的"简洁至上"原则 |
| Mermaid 图表并非在所有 PR 查看环境中渲染（邮件、Slack 预览） | Mermaid 源码作为文本回退可读；TB 方向保持源码紧凑 |
| 图表准确性——没有代码可供验证 | 验证指令（与同级 skill 相同）检查图表是否与 diff 匹配 |

## 来源与参考

- 相关 PR：#437（brainstorm 视觉辅助）、#440（plan 视觉辅助）
- 相关计划：`docs/plans/2026-03-29-001-feat-brainstorm-visual-aids-plan.md`、`docs/plans/2026-03-29-002-feat-plan-visual-aids-plan.md`
- 机构经验：`docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md`
- GitHub mermaid 支持：自 2022 年起原生支持 PR 描述
