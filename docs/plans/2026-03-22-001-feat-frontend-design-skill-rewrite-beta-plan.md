---
title: "feat: 用分层架构和视觉验证重写 frontend-design skill"
type: feat
status: completed
date: 2026-03-22
origin: docs/brainstorms/2026-03-22-frontend-design-skill-improvement.md
---

# feat: 用分层架构和视觉验证重写 frontend-design skill

## 概述

将 `frontend-design` skill 从 43 行的美学宣言重写为一个结构化的分层 skill，能够检测现有设计系统、提供上下文特定的指导，并通过浏览器截图验证自身输出。在 `ce-work-beta` 中添加一个精准的触发器，以便在没有 Figma 设计的 UI 任务中加载该 skill。

## 问题框架

当前的 skill 提供了模糊的创作鼓励（"be bold"、"choose a BOLD aesthetic direction"），但缺乏实用结构。它没有检测现有设计系统的机制，没有上下文特定的指导（落地页 vs 仪表板 vs 现有应用中的组件），没有具体约束，没有无障碍指导，也没有验证步骤。Beta 工作流（`ce:plan-beta` -> `deepen-plan-beta` -> `ce:work-beta`）没有办法调用它 -- 该 skill 实际上已被孤立。

两个外部来源为重新设计提供了信息：Anthropic 的官方 frontend-design skill（与我们的几乎相同，有同样的空白）和 OpenAI 2026 年 3 月的全面 frontend skill（参见 origin: `docs/brainstorms/2026-03-22-frontend-design-skill-improvement.md`）。

## 需求追溯

- R1. 在应用观点化指导之前检测现有设计系统（Layer 0）
- R2. 强制执行权威层级：现有设计系统 > 用户说明 > skill 默认值
- R3. 提供构建前规划步骤（视觉论点、内容计划、交互计划）
- R4. 用具体约束涵盖排版、颜色、构图、动效、无障碍和图像
- R5. 提供上下文特定模块：落地页、应用/仪表板、组件/功能
- R6. 在现有应用中工作时，模块 C（组件/功能）为默认
- R7. 两层反模式系统：可覆盖的默认值 vs 质量底线
- R8. 通过浏览器截图进行视觉自我验证，并带工具级联
- R9. 跨智能体平台兼容（Claude Code、Codex、Gemini CLI）
- R10. ce-work-beta 在没有 Figma 设计的 UI 任务中加载该 skill
- R11. 验证截图复用 -- skill 的截图满足 ce-work-beta 第 4 阶段的要求

## 范围边界

- `frontend-design` skill 本身处理所有设计指导和验证。ce-work-beta 只获得一个触发器。
- 不修改 ce-work（非 beta）。
- 不修改 design-iterator 智能体。该 skill 不调用它。
- agent-browser skill 是上游分发的，不修改。
- design-iterator 的 `<frontend_aesthetics>` 块（复制了当前 skill 内容）不在本计划中清理 -- 这是单独的后续工作。

## 背景与研究

### 相关代码和模式

- `plugins/compound-engineering/skills/frontend-design/SKILL.md` -- 完整重写的目标（当前 43 行）
- `plugins/compound-engineering/skills/ce-work-beta/SKILL.md` -- 精准第 2 阶段添加的目标（第 210-219 行，在 Figma Design Sync 和 Track Progress 之间）
- `plugins/compound-engineering/skills/ce-plan-beta/SKILL.md` -- 跨智能体交互模式的参考（模式 A：平台阻塞问题工具及其命名等价物）
- `plugins/compound-engineering/skills/reproduce-bug/SKILL.md` -- 跨智能体模式参考
- `plugins/compound-engineering/skills/agent-browser/SKILL.md` -- 上游分发，浏览器自动化 CLI 参考
- `plugins/compound-engineering/agents/design/design-iterator.md` -- 包含与当前 skill 重叠的 `<frontend_aesthetics>` 块；当两者都加载时，新 skill 将取代它
- `plugins/compound-engineering/AGENTS.md` -- skill 合规检查清单（跨平台交互、工具选择、引用规则）

### 制度性经验

- **跨平台工具引用**（`docs/solutions/skill-design/compound-refresh-skill-improvements.md`）：永远不要只硬编码一个工具名并带逃生通道。使用以能力为先的语言，带平台示例和纯文本回退。反模式表直接适用。
- **Beta skill 框架**（`docs/solutions/skill-design/beta-skills-framework.md`）：frontend-design 不是 beta skill -- 它是一个正在改进的稳定 skill。ce-work-beta 应通过其稳定名称引用它。
- **Codex skill 转换**（`docs/solutions/codex-skill-prompt-entrypoints.md`）：Skill 按原样复制到 Codex。SKILL.md 中的斜杠引用不会被重写。使用语义措辞（"load the `agent-browser` skill"）而非斜杠语法。
- **上下文 token 预算**（`docs/plans/2026-02-08-refactor-reduce-plugin-context-token-usage-plan.md`）：描述字段的唯一工作是发现。提议的 6 行描述很适合该预算。
- **脚本优先架构**（`docs/solutions/skill-design/script-first-skill-architecture.md`）：当 skill 的核心价值就是模型的判断时，脚本优先不适用。Frontend-design 是基于判断的。检测检查表应内联，而不是放在引用文件中。

## 关键技术决策

- **没有 `disable-model-invocation`**：该 skill 应在模型检测到前端工作时自动调用。当前 skill 没有它；重写保留了这一点。
- **删除 `license` frontmatter 字段**：只有当前的 frontend-design skill 有这个字段。没有其他 skill 使用它。为了一致性删除它。
- **所有内容内联在 SKILL.md 中**：没有引用文件或 scripts 目录。该 skill 是纯指导（约 300-400 行 markdown）。检测检查表、上下文模块、反模式、验收检查和验证级联都存在于一个文件中。
- **修复 ce-work-beta 重复编号**：当前第 2 阶段有两个编号为 "6." 的项目（Figma Design Sync 和 Track Progress）。在插入新部分时一并修复。
- **框架条件动画默认值**：CSS 动画作为通用基线。React 用 Framer Motion，Vue 用 Vue Transition / Motion One，Svelte 用 Svelte transitions。仅在未检测到现有动画库时使用。
- **仅语义 skill 引用**：将 agent-browser 引用为 "load the `agent-browser` skill" 而不是 `/agent-browser`。根据 AGENTS.md 和 Codex 转换经验。

## 开放问题

### 规划中已解决

- **该 skill 应该有 `disable-model-invocation: true` 吗？** 不。它应该为前端工作自动调用。当前 skill 没有它。
- **模块 A/B 应该在现有应用中应用吗？** 不。在现有应用内部工作时，无论构建什么，始终默认使用模块 C。模块 A 和 B 用于绿地工作。
- **`license` 字段应该保留吗？** 不。它对该 skill 是唯一的，与所有其他 skill 不一致。

### 推迟到实现

- **重写 skill 的确切行数**：估计 300-400 行。实现者应优先考虑清晰而非简洁，但避免臃肿。
- **design-iterator 的 `<frontend_aesthetics>` 块是否需要更新**：超出范围。当加载新 skill 时，它将取代该块。清理是单独的后续工作。

## 实现单元

- [x] **单元 1：重写 frontend-design SKILL.md**

  **目标：** 用完整的分层 skill 替换 43 行的美学宣言，涵盖检测、规划、指导、上下文模块、反模式、验收检查和视觉验证。

  **需求：** R1、R2、R3、R4、R5、R6、R7、R8、R9

  **依赖：** 无

  **文件：**
  - 修改：`plugins/compound-engineering/skills/frontend-design/SKILL.md`

  **方法：**
  - 完整重写，仅保留当前 frontmatter 中的 `name` 字段
  - 使用头脑风暴文档中的优化描述（参见 origin: "Skill Description (Optimized)" 部分）
  - 结构为：Frontmatter -> Preamble（权威层级、工作流预览）-> Layer 0（带具体检查表的上下文检测、模式分类、跨平台问题模式）-> Layer 1（构建前规划）-> Layer 2（设计指导核心，包含排版、颜色、构图、动效、无障碍、图像的小节）-> 上下文模块（A/B/C）-> 硬规则与反模式（两层）-> 验收检查 -> 视觉验证（带范围控制的工具级联）
  - 从当前 skill 继承：反 AI 垃圾身份、绿地创作能量、语调选择练习、差异化提示词
  - 应用 AGENTS.md skill 合规检查清单：祈使语气、以能力为先的工具引用并带平台示例、语义 skill 引用、没有用于探索的 shell 配方、带回退的跨平台问题模式
  - 所有规则都框定为服从现有设计系统和用户说明的默认值
  - 文案指导使用 "Every sentence should earn its place. Default to less copy, not more."（不是任意的百分比阈值）
  - 动画默认值是框架条件的：CSS 基线，然后 Framer Motion（React）、Vue Transition/Motion One（Vue）、Svelte transitions（Svelte）
  - 视觉验证级联：现有项目工具 -> 浏览器 MCP 工具 -> agent-browser CLI（加载 `agent-browser` skill 进行设置）-> 心理审查作为最后手段
  - 一次带范围控制的验证遍历（"sanity check, not pixel-perfect review"）
  - 说明与 design-iterator 的关系："For iterative refinement beyond a single pass, see the `design-iterator` agent"

  **遵循的模式：**
  - `plugins/compound-engineering/skills/ce-plan-beta/SKILL.md` -- 跨智能体交互模式（模式 A）
  - `plugins/compound-engineering/skills/reproduce-bug/SKILL.md` -- 跨智能体工具引用模式
  - `plugins/compound-engineering/AGENTS.md` -- skill 合规检查清单
  - `docs/solutions/skill-design/compound-refresh-skill-improvements.md` -- 工具引用的反模式表

  **测试场景：**
  - Skill 通过 AGENTS.md skill 合规检查清单中的所有项目
  - 描述字段存在并遵循 "what + when" 格式
  - 没有硬编码的 Claude 特定工具名称而没有平台等价物
  - 没有对其他 skill 的斜杠引用（使用语义措辞）
  - 没有 `TodoWrite`/`TodoRead` 引用
  - 没有用于常规文件探索的 shell 命令
  - 跨平台问题模式包含 AskUserQuestion、request_user_input、ask_user 和回退
  - 所有设计规则明确框定为默认值（不是绝对值）
  - Layer 0 检测检查表是具体的（特定的文件模式和配置名称）
  - 模式分类有清晰的阈值（4+ 信号 = 现有，1-3 = 部分，0 = 绿地）
  - 视觉验证部分语义地引用 agent-browser（"load the `agent-browser` skill"）

  **验证：**
  - `grep -E 'description:' plugins/compound-engineering/skills/frontend-design/SKILL.md` 返回优化后的描述
  - `grep -E '^\`(references|assets|scripts)/[^\`]+\`' plugins/compound-engineering/skills/frontend-design/SKILL.md` 返回空（无未链接引用）
  - 手动审查确认分层结构与头脑风暴文档的 "Skill Structure" 大纲匹配
  - `bun run release:validate` 通过

- [x] **单元 2：向 ce-work-beta 第 2 阶段添加 frontend-design 触发器**

  **目标：** 在 ce-work-beta 第 2 阶段插入一个条件部分，在没有 Figma 设计的 UI 任务中加载 `frontend-design` skill，并修复重复的项目编号。

  **需求：** R10、R11

  **依赖：** 单元 1（skill 必须以新形式存在，引用才有意义）

  **文件：**
  - 修改：`plugins/compound-engineering/skills/ce-work-beta/SKILL.md`

  **方法：**
  - 在第 217 行（Figma Design Sync 之后）和第 219 行（Track Progress 之前）之间插入新部分
  - 新部分标题为 "Frontend Design Guidance"（如适用），遵循与 Figma Design Sync 相同的条件模式
  - 内容：UI 任务检测启发式（实现文件包含 views/templates/components/layouts/pages、创建用户可见路由、计划文本包含 UI/frontend/design 语言，或任务在浏览器中构建用户可见的东西）+ 加载 `frontend-design` skill 的指示 + 说明 skill 的验证截图满足第 4 阶段的截图要求
  - 修复重复的 "6." 编号：Figma Design Sync = 6，Frontend Design Guidance = 7，Track Progress = 8
  - 保持添加内容在约 10 行以内，包括启发式和验证复用说明
  - 使用语义 skill 引用："load the `frontend-design` skill"（不是斜杠语法）

  **遵循的模式：**
  - 现有的 Figma Design Sync 部分（第 210-217 行）-- 相同的条件 "(if applicable)" 模式，相同的简洁程度

  **测试场景：**
  - 新部分遵循与 Figma Design Sync 部分相同的格式
  - 第 2 阶段没有重复的项目编号
  - 使用语义 skill 引用（frontend-design 没有斜杠语法）
  - 验证截图复用是显式的
  - `bun run release:validate` 通过

  **验证：**
  - 第 2 阶段项目按顺序编号，没有重复
  - 新部分语义地引用 `frontend-design` skill
  - 验证复用说明存在
  - `bun run release:validate` 通过

## 全系统影响

- **交互图：** frontend-design skill 是可自动调用的（没有 `disable-model-invocation`）。加载后，它可能与以下交互：agent-browser CLI（用于验证截图）、浏览器 MCP 工具或现有项目浏览器工具。ce-work-beta 第 2 阶段将条件触发 skill 加载。当 skill 和智能体在同一上下文中都处于活跃状态时，design-iterator 智能体的 `<frontend_aesthetics>` 块将被取代。
- **错误传播：** 如果验证的浏览器工具不可用，skill 会回退到心理审查。没有硬失败路径。
- **状态生命周期风险：** 无。这是 markdown 文档工作 -- 没有运行时状态、没有数据、没有迁移。
- **API 表面一致性：** skill 描述的变化影响 Claude 如何发现和触发该 skill。新描述更广泛（涵盖现有应用修改），可能会提高触发率。
- **集成覆盖：** 主要集成是 ce-work-beta -> frontend-design skill -> agent-browser。应使用 beta 工作流中的 UI 任务手动端到端测试此流程。

## 风险与依赖

- **触发率变化：** 更广泛的描述可能导致 skill 在边界情况下触发（例如，触及一个 CSS 类的任务）。通过 Layer 0 检测步骤来缓解，该步骤将快速识别 "existing system" 模式并短路大部分观点化指导。
- **Skill 长度：** 估计 300-400 行对于 skill 主体来说相当可观。通过分层架构来缓解 -- 处于 "existing system" 模式的智能体可以完全跳过 Layer 2 的观点化部分。
- **design-iterator 重叠：** design-iterator 的 `<frontend_aesthetics>` 块现在部分复制了 skill 的 Layer 2 内容。不是功能问题（skill 在加载时取代它），但会造成维护开销。已标记为后续清理。

## 来源与参考

- **原始文档：** [docs/brainstorms/2026-03-22-frontend-design-skill-improvement.md](docs/brainstorms/2026-03-22-frontend-design-skill-improvement.md)
- 相关代码：`plugins/compound-engineering/skills/frontend-design/SKILL.md`、`plugins/compound-engineering/skills/ce-work-beta/SKILL.md`
- 外部灵感：Anthropic 官方 frontend-design skill、OpenAI "Designing Delightful Frontends with GPT-5.4" skill（2026 年 3 月）
- 制度性学习：`docs/solutions/skill-design/compound-refresh-skill-improvements.md`、`docs/solutions/skill-design/beta-skills-framework.md`、`docs/solutions/codex-skill-prompt-entrypoints.md`
