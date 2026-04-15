---
title: "feat: 为 ce:review 添加 CLI 智能体就绪条件化角色"
type: feat
status: active
date: 2026-03-30
origin: docs/brainstorms/2026-03-30-cli-readiness-review-persona-requirements.md
---

# 为 ce:review 添加 CLI 智能体就绪条件化角色

## 概述

创建一个轻量级审查角色，在 ce:review 期间评估 CLI 代码的智能体就绪性。该角色将独立的 `cli-agent-readiness-reviewer` 智能体的 7 条原则提炼成一个紧凑的、以 diff 为核心的审查者，生成结构化的 JSON 发现——与每个其他条件化角色（security-reviewer、performance-reviewer 等）的模式相匹配。

## 问题框架

`cli-agent-readiness-reviewer` 智能体存在，但仅在某人知道调用它时才会触发。通过 ce:review 的 CLI 代码不会获得智能体就绪性反馈。添加一个条件化角色可以使其自动化。（参见 origin：docs/brainstorms/2026-03-30-cli-readiness-review-persona-requirements.md）

## 需求追溯

- R1. 编排器基于 diff 分析进行条件化选择
- R2. 在 CLI 命令定义、参数解析、CLI 框架使用时激活
- R3. 与 agent-native-reviewer 的范围不重叠
- R4. 自限定范围：从 diff 中检测框架和识别命令
- R5. 标准 JSON 发现模式输出
- R6. 严重度映射：Blocker->P1、Friction->P2、Optimization->P3（永不 P0——CLI 就绪性问题不会导致崩溃或损坏）
- R7. 自动修复类别：`manual` 或 `advisory`，所有者为 `human`
- R8. suggested_fix 中的框架惯用推荐
- R9. 新角色智能体文件 + 角色目录条目
- R10. 独立智能体保持不变

## 范围边界

- 不修改独立的 `cli-agent-readiness-reviewer` 智能体
- 不为 ce:brainstorm 或 ce:plan 添加 CLI 感知
- 不引入 CLI 就绪性发现的自动修复

## 上下文与研究

### 相关代码与模式

- 角色智能体模式：`plugins/compound-engineering/agents/review/security-reviewer.md`（3.4 KB）、`performance-reviewer.md`（3.0 KB）——需要遵循的精确结构
- 角色目录：`plugins/compound-engineering/skills/ce-review/references/persona-catalog.md`——跨领域条件化部分
- 子智能体模板：`plugins/compound-engineering/skills/ce-review/references/subagent-template.md`——提供输出模式、范围规则、PR 上下文（角色不需要包含这些）
- 独立智能体：`plugins/compound-engineering/agents/review/cli-agent-readiness-reviewer.md`（24.3 KB）——需要提炼的 7 条原则来源
- Agent-native-reviewer：`plugins/compound-engineering/agents/review/agent-native-reviewer.md`——不重叠领域参考

### 机构经验

- 条件化角色为 3.0-5.7 KB，具有固定结构：frontmatter、身份段落、狩猎模式、置信度校准、抑制列表、输出格式
- 子智能体模板注入发现模式、范围规则和 PR 上下文——角色文件只需要领域特定内容
- 激活由编排器判断（而非关键词匹配）——目录描述概念领域

## 关键技术决策

- **提炼，不要复刻**：7 条原则变成约 8 条狩猎模式要点。角色中没有框架惯用参考——模型使用其对检测到框架的通用知识来提供 `suggested_fix` 的特异性。保持角色在 5 KB 以下。（参见 origin：关键技术决策——"新角色智能体文件"）
- **全部 7 条原则，按命令类型加权**：在每次分派时评估所有原则，但包含一个精简的命令类型优先级表，使角色能够适当地加权发现（例如，结构化输出对读取/查询命令最重要，幂等性对变更命令最重要）。限制在约 5-7 条发现以避免泛滥。（解决了 origin 中推迟的问题）
- **严重度上限为 P1**：CLI 就绪性问题永远不会达到 P0。Blocker->P1、Friction->P2、Optimization->P3。（参见 origin：关键技术决策）
- **无自动修复**：所有发现使用 `manual` 或 `advisory` 的 autofix_class，所有者为 `human`。CLI 就绪性发现需要设计判断。（参见 origin：关键技术决策）
- **框架检测作为行为指令**：不是嵌入框架特定模式，而是指示角色"从 diff 中的导入检测 CLI 框架，并在 suggested_fix 中提供框架惯用的推荐。"这保持了文件小巧同时满足 R8。

## 开放问题

### 规划中已解决

- **从独立智能体中提取多少内容？** 将 7 条原则提炼成狩猎模式要点（每条约 1 句话）。包含一个精简的命令类型优先级表。没有框架惯用参考，没有逐步方法论，没有示例部分。目标约 4 KB。
- **全部原则还是优先排序？** 全部 7 条，按命令类型加权。角色从 diff 中检测命令类型并调整哪些原则获得最多关注。每次审查限制在 5-7 条发现。

### 推迟到实现阶段

- 狩猎模式要点的精确措辞——将在编写智能体文件时使用独立智能体的原则描述作为源材料进行细化

## 实现单元

- [ ] **单元 1：创建角色智能体文件**

**目标：** 在 review agents 目录中创建 `cli-readiness-reviewer.md`，遵循现有条件化角色的精确结构。

**需求：** R4、R5、R6、R7、R8

**依赖：** 无

**文件：**
- 创建：`plugins/compound-engineering/agents/review/cli-readiness-reviewer.md`

**方法：**
- 遵循 `security-reviewer.md` 和 `performance-reviewer.md` 的精确结构：frontmatter、身份段落、狩猎模式、置信度校准、抑制列表、输出格式
- Frontmatter：`name: cli-readiness-reviewer`，标准条件化角色格式的描述，`model: inherit`，`tools: Read, Grep, Glob, Bash`，`color: blue`
- 身份段落：确立角色的视角——评估 CLI 代码对自主智能体的服务程度，而不仅仅是对人类用户
- "What you're hunting for" 部分：将 7 条原则提炼成约 8 个要点。每个要点命名问题模式及其对智能体的重要性。包含精简的命令类型优先级注释
- "Confidence calibration"：对于 diff 中直接可见的问题（缺少 --json 标志、没有绕过的提示）为高置信度（0.80+）；对于依赖 diff 之外上下文的问题（其他命令是否已有结构化输出）为中等置信度（0.60-0.79）；低置信度（<0.60）则抑制
- "What you don't flag"：agent-native 对等关注点（那是 agent-native-reviewer 的领域）、非 CLI 代码、框架选择本身、测试文件、仅文档变更
- "Output format"：标准 JSON 模板，严重度上限为 P1，autofix_class 限制为 `manual`/`advisory`，所有者始终为 `human`
- 包含严重度映射指导：Blocker->P1、Friction->P2、Optimization->P3
- 包含框架检测指令："从 diff 中的导入检测 CLI 框架。在 suggested_fix 中引用框架惯用模式（例如 Click 装饰器、Cobra 持久标志、clap derive 宏）。"

**遵循的模式：**
- `plugins/compound-engineering/agents/review/security-reviewer.md`——结构、部分、大小
- `plugins/compound-engineering/agents/review/performance-reviewer.md`——结构、简洁
- `plugins/compound-engineering/agents/review/cli-agent-readiness-reviewer.md`——需要提炼的 7 条原则来源（原则 1-7，第 94-252 行）

**测试场景：**
- 正常路径：角色文件解析出包含所有必填字段（name、description、model、tools、color）的有效 YAML frontmatter
- 正常路径：角色内容遵循 6 部分结构（身份、狩猎模式、校准、抑制、输出格式）
- 边界情况：角色文件大小在现有角色的 3-5.7 KB 范围内（不会因框架参考材料而膨胀）

**验证：**
- 文件存在于预期路径且 frontmatter 有效
- 文件遵循现有条件化角色的精确 6 部分结构
- 文件大小在 6 KB 以下
- 所有 7 条 CLI 就绪性原则都在狩猎模式中得到体现
- 严重度指导上限为 P1
- 自动修复类别限制为 manual/advisory
- 没有从独立智能体复制框架惯用参考

---

- [ ] **单元 2：将角色添加到目录**

**目标：** 在 ce:review 角色目录中注册新角色，以便编排器知道何时分派它。

**需求：** R1、R2、R3、R9

**依赖：** 单元 1

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-review/references/persona-catalog.md`
- 修改：`plugins/compound-engineering/README.md`

**方法：**
- 在跨领域条件化角色表中添加一行
- 角色名称：`cli-readiness`
- 智能体引用：`compound-engineering:review:cli-readiness-reviewer`
- 激活："CLI 命令定义、参数解析、CLI 框架使用、命令处理器实现"
- 使用与其他条件化角色一致的领域描述风格（而非框架名称）
- 放在现有条件化角色之后、特定技术栈部分之前
- 将 persona-catalog.md 中的部分标题从 "Conditional (7 personas)" 更新为 "Conditional (8 personas)"
- 将 persona-catalog.md 标题和 ce-review SKILL.md 中的角色总数从 16 更新为 17
- 在 `plugins/compound-engineering/README.md` 的 Review agents 表格中添加 cli-readiness-reviewer，并验证智能体数量

**遵循的模式：**
- `persona-catalog.md` 中现有的条件化角色条目（security、performance、api-contract 等）

**测试场景：**
- 正常路径：`bun test` 通过（无 frontmatter 或解析回归）
- 正常路径：目录条目遵循与其他条件化角色相同的列格式
- 边界情况：激活描述使用领域语言，而非特定框架名称

**验证：**
- 目录在跨领域条件化部分有一行新的 cli-readiness
- 智能体引用使用完全限定命名空间
- 激活描述是领域级别的，而非关键词级别的

## 系统级影响

- **交互图：** ce:review 的编排器读取 diff，决定与其他条件化角色一起分派 cli-readiness-reviewer。发现通过标准合并/去重流水线（第 5 阶段）流入审查报告
- **API 表面对等性：** agent-native-reviewer 覆盖 UI/智能体对等性；cli-readiness-reviewer 覆盖 CLI 智能体友好性。两者可能在同一 diff 上激活——它们的发现是互补的，由 ce:review 现有的去重指纹处理
- **不变量：** 独立的 `cli-agent-readiness-reviewer` 智能体未被触碰。直接调用继续完全按以前工作

## 风险与依赖

| 风险 | 缓解措施 |
|------|----------|
| 如果原则提炼不够，角色会过大 | 目标 4 KB，以 security-reviewer 作为大小基准。如果超过 6 KB，削减框架指导 |
| 角色发现充斥低信号项淹没审查 | 通过置信度校准限制在 5-7 条发现。优化级别项获得 P3 严重度（由用户自行决定） |

## 来源与参考

- **起源文档：** [docs/brainstorms/2026-03-30-cli-readiness-review-persona-requirements.md](docs/brainstorms/2026-03-30-cli-readiness-review-persona-requirements.md)
- 相关代码：`plugins/compound-engineering/agents/review/security-reviewer.md`、`performance-reviewer.md`
- 相关代码：`plugins/compound-engineering/agents/review/cli-agent-readiness-reviewer.md`（7 条原则来源）
- 相关代码：`plugins/compound-engineering/skills/ce-review/references/persona-catalog.md`
