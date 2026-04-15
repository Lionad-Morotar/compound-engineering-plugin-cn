---
title: "feat: 用基于角色的审查流水线替换 document-review"
type: feat
status: completed
date: 2026-03-23
deepened: 2026-03-23
origin: docs/brainstorms/2026-03-23-plan-review-personas-requirements.md
---

# 用基于角色的审查流水线替换 document-review

## 概述

将单声道的 `document-review` skill 替换为一个多角色审查流水线，并行分派专门的审查者智能体。两个常驻角色（coherence、feasibility）在每次审查时运行。四个条件角色（product-lens、design-lens、security-lens、scope-guardian）基于文档内容分析激活。质量问题自动修复；战略性问题呈现给用户。

## 问题框架

当前的 `document-review` 通过单一评估者声音应用五个通用标准（Clarity、Completeness、Specificity、Appropriate Level、YAGNI）。这遗漏了角色特定的关注点：安全工程师、产品负责人和设计审查者在同一份计划中看到的是不同的问题。`ce:review` skill 已经证明，多角色审查能为代码产生更丰富、更可操作的反馈。同样的架构适用于计划/需求审查。（参见 origin: docs/brainstorms/2026-03-23-plan-review-personas-requirements.md）

## 需求追溯

- R1. 用角色流水线替换 document-review，并行分派专门的智能体
- R2. 2 个常驻角色：coherence、feasibility
- R3. 4 个条件角色：product-lens、design-lens、security-lens、scope-guardian
- R4. 从文档内容自动检测条件角色的相关性
- R5. 混合操作模型：自动修复质量问题，呈现战略性问题
- R6. 结构化发现，包含置信度、去重、综合报告
- R7. 与所有 4 个调用者（brainstorm、plan、plan-beta、deepen-plan-beta）向后兼容
- R8. 与未来自动化工作流兼容的流水线

## 范围边界

- 不添加新的调用者或流水线集成
- 不改变 deepen-plan-beta 行为
- 不添加用户配置的角色选择
- 不发明新的审查框架 -- 将已建立的审查模式融入各个角色
- 不修改任何 4 个现有的调用者 skill

## 背景与研究

### 相关代码和模式

- `plugins/compound-engineering/skills/ce-review/SKILL.md` -- 多智能体编排参考：通过 Task 工具并行分派、常驻 + 条件智能体、P1/P2/P3 严重度、带去重的发现综合
- `plugins/compound-engineering/skills/document-review/SKILL.md` -- 要替换的当前单声道 skill。关键合约："Review complete" 终端信号
- `plugins/compound-engineering/agents/review/*.md` -- 15 个现有审查智能体。Frontmatter 模式：`name`、`description`、`model: inherit`。正文：示例块、角色定义、分析协议、输出格式
- `plugins/compound-engineering/AGENTS.md` -- 智能体命名：完全限定 `compound-engineering:<category>:<agent-name>`。智能体放置：`agents/<category>/<name>.md`

### 调用者集成点

所有 4 个调用者使用相同的合约：
- `ce-brainstorm/SKILL.md` 第 301 行："Load the `document-review` skill and apply it to the requirements document"
- `ce-plan/SKILL.md` 第 592 行："Load `document-review` skill"
- `ce-plan-beta/SKILL.md` 第 611 行："Load the `document-review` skill with the plan path"
- `deepen-plan-beta/SKILL.md` 第 402 行："Load the `document-review` skill with the plan path"

所有调用者都期望 "Review complete" 作为终端信号。没有调用者检查特定的输出格式。不需要调用者变更。

### 制度性经验

- **子智能体设计**（docs/solutions/skill-design/compound-refresh-skill-improvements.md）：每个角色智能体需要显式上下文（文件路径、范围、输出格式）-- 不要依赖继承的上下文。使用原生文件工具，而不是 shell 命令。避免硬编码工具名称；使用以能力为先的语言并带平台示例。
- **并行分派安全**：角色审查者是只读的（分析文档，不修改它）。并行分派是安全的。这与 compound-refresh 不同，后者使用顺序子智能体是因为它们修改了文件。
- **矛盾发现**：有 6 个独立的审查者，发现会冲突（scope-guardian 想删减；coherence 想保留以维持叙述流畅）。综合需要冲突解决规则，而不仅仅是去重。
- **分类流水线排序**（docs/solutions/skill-design/claude-permissions-optimizer-classification-fix.md）：流水线顺序很重要：过滤 -> 规范化 -> 分组 -> 阈值 -> 重新分类 -> 输出。分组后的安全检查捕获误分类的发现。分类逻辑的单一事实来源。
- **Beta skill 框架**（docs/solutions/skill-design/beta-skills-framework.md）：由于我们要完全替换 document-review（不是并行运行），beta 框架在这里不适用。

### 研究洞察：iterative-engineering plan-review

iterative-engineering 插件（v1.16.1）实现了一个成熟的 plan-review skill，带有角色智能体。应采用的关键架构模式：

**结构化输出合约**：所有角色以一致的类 JSON 结构返回发现，包含：title（<=10 词）、priority（HIGH/MEDIUM/LOW）、section、line、why_it_matters（影响而非症状）、confidence（0.0-1.0）、evidence（引用文本，至少 1 条）、可选 suggestion。这种一致性使可靠的综合成为可能。

**基于指纹的去重**：`normalize(section) + line_bucket(line, +/-5) + normalize(title)`。当指纹匹配时：保留最高优先级、最高置信度、合并证据、记录所有审查者。这比基于判断的去重更精确。

**残余关注**：低于置信度阈值（0.50）的发现作为残余关注单独存储。在综合过程中，如果残余关注与其他审查者的发现重叠，或描述了具体的阻塞风险，则将其提升为发现。这捕获了一个角色模糊看到但另一个角色证实的问题。

**每角色置信度校准**：每个角色定义自己的置信度区间 -- 对其领域而言 HIGH（0.80+）、MODERATE（0.60-0.79）和 LOW 分别意味着什么。这防止了苹果与橙子的置信度比较。

**显式抑制条件**：每个角色列出它不应标记的内容（例如，coherence 抑制风格偏好和缺失内容；feasibility 抑制实现风格选择）。这防止了噪音并保持角色聚焦。

**子智能体提示词模板**：一个共享模板包装每个角色的身份 + 输出模式 + 审查上下文。这确保了所有角色的一致行为，而无需在每个智能体文件中重复样板。

### 已建立的审查模式

三种经过验证的审查方法为特定角色提供了行为基础：

**前提挑战模式（-> product-lens 角色）：**
- 核心范围挑战的 3 个问题：(1) 这是正确的问题吗？不同的框架能否产生更简单/更有影响力的解决方案？(2) 实际的用户/业务成果是什么？该计划是最直接的路径吗？(3) 如果我们什么都不做会怎样？真实的痛点还是假设的？
- 实现替代方案：产生 2-3 种方法，包含工作量（S/M/L/XL）、风险（低/中/高）、优缺点
- 构建前搜索：第 1 层（常规）、第 2 层（搜索结果）、第 3 层（第一性原理）

**维度评分模式（-> design-lens 角色）：**
- 0-10 评分循环：评分维度 -> 解释差距（"4 因为 X；10 会有 Y"）-> 建议修复 -> 重新评分 -> 重复
- 7 次评估遍历：信息架构、交互状态覆盖、用户旅程/情感弧线、AI 垃圾风险、设计系统对齐、响应式/无障碍、未解决的设计决策
- AI 垃圾黑名单：10 个可识别的 AI 生成模式需要避免（3 列功能网格、紫色渐变、彩色圆圈中的图标、统一圆角等）

**现有代码审计模式（-> scope-guardian + feasibility 角色）：**
- "What already exists?" 检查：(1) 什么现有代码部分/完全解决了每个子问题？(2) 对于所述目标，最小变更集是什么？(3) 复杂性检查（>8 个文件或 >2 个新类 = 异味）。(4) 每种架构模式的搜索检查。(5) TODOS 交叉引用
- 完整性原则：使用 AI，完整性的成本便宜 10-100 倍。如果捷径节省人类小时数但使用 AI 只需几分钟，推荐完整版本
- 错误与救援图：对于每个可能失败的方法/代码路径，命名异常类、触发条件、处理程序和面向用户的结果

## 关键技术决策

- **智能体，而非内联提示词**：角色审查者作为 `agents/review/` 下的智能体文件实现。这支持通过 Task 工具并行分派，遵循已建立的模式，并保持 SKILL.md 专注于编排。（解决 origin 中的推迟问题）

- **结构化输出合约与 ce:review-beta（PR #348）对齐**：相同的规范化机制 -- findings-schema.json、subagent-template.md、review-output-template.md 作为引用文件。在适用的地方使用相同的字段名和枚举（严重度 P0-P3、autofix_class、owner、confidence、evidence）。文档特定调整：`section` 替换 `file`+`line`，`deferred_questions` 替换 `testing_gaps`，删除 `pre_existing`。每个角色定义自己的置信度校准和抑制条件。（解决 origin 中的推迟问题 -- 输出格式）

- **基于内容的激活启发式**：编排器 skill 检查文档中的关键词和结构模式以选择条件角色。启发式定义在 skill 中，而不是在智能体中 -- 这保持了选择逻辑的集中化，使智能体专注于审查。（解决 origin 中的推迟问题）

- **综合后的单独自动修复遍历**：角色是只读的（仅产生发现）。在去重和综合之后，编排器在一次遍历中应用质量问题的自动修复，然后呈现战略性问题。这防止了多个智能体的冲突编辑。（解决 origin 中的推迟问题）

- **不需要调用者修改**："Review complete" 合约就足够了。所有 4 个调用者通过 skill 名称引用 document-review，并检查终端信号。（解决 origin 中的推迟问题）

- **基于指纹的去重优于基于判断的去重**：使用 `normalize(section) + normalize(title)` 指纹进行确定性去重。比要求模型在综合时 "remove duplicates" 更可靠。当指纹匹配时：保留最高严重度、最高置信度、合并证据、记录所有同意的审查者。

- **带跨角色提升的残余关注**：低于 0.50 置信度的发现作为残余关注存储。在综合过程中，如果被另一个角色证实，或描述了具体的阻塞风险，则提升为发现。这捕获了一个角色模糊看到但另一个角色证实的问题。

## 开放问题

### 规划中已解决

- **智能体类别**：放在 `agents/review/` 下，与现有代码审查智能体一起。名称是独立的（coherence-reviewer、feasibility-reviewer 等），不与现有智能体冲突。完全限定：`compound-engineering:review:<name>`。
- **并行 vs 串行分派**：始终并行。每次运行 2-6 个智能体（低于 ce:review 模式中 5 的自动串行阈值）。即使在最大值（6）时，这些也是范围受限的文档审查者，读取单个文档，而不是扫描代码库的代码分析器。
- **审查模式集成**：前提挑战 -> product-lens 开场。维度评分 -> design-lens 评估方法。现有代码审计 -> scope-guardian 开场。这些作为智能体行为融入，而不是单独的编排机制。
- **输出格式**：与 ce:review-beta（PR #348）规范化模式对齐。相同机制：JSON 模式引用文件、共享子智能体模板、输出模板。相同枚举（P0-P3 严重度、autofix_class、owner）。文档特定字段替换：`section` 替换 `file`+`line`，`deferred_questions` 替换 `testing_gaps`，删除 `pre_existing`。

### 推迟到实现

- 条件角色激活的确切关键词列表 -- 从明显的信号开始，根据实际使用进行细化
- 自动修复遍历在应用变更后是否应重新读取文档以验证一致性，还是信任单次遍历

## 高层技术设计

> *这说明了预期方法，是审查的方向性指导，不是实现规范。实现智能体应将其视为上下文，而不是要复现的代码。*

```
Document Review Pipeline Flow:

1. READ document
2. CLASSIFY document type (requirements doc vs plan)
3. ANALYZE content for conditional persona signals
   - product signals? -> activate product-lens
   - design/UI signals? -> activate design-lens
   - security/auth signals? -> activate security-lens
   - scope/priority signals? -> activate scope-guardian
4. ANNOUNCE review team with per-conditional justifications
5. DISPATCH agents in parallel via Task tool
   - Always: coherence-reviewer, feasibility-reviewer
   - Conditional: activated personas from step 3
   - Each receives: subagent-template.md populated with persona + schema + doc content
6. COLLECT findings from all agents (validate against findings-schema.json)
7. SYNTHESIZE
   a. Validate: check structure compliance against schema, drop malformed
   b. Confidence gate: suppress findings below 0.50
   c. Deduplicate: fingerprint matching, keep highest severity/confidence
   d. Promote residual concerns: corroborated or blocking -> promote to finding
   e. Resolve contradictions: conflicting personas -> combined finding, manual + human
   f. Route: safe_auto -> apply, everything else -> present
8. APPLY safe_auto fixes (edit document inline, single pass)
9. PRESENT remaining findings to user, grouped by severity
10. FORMAT output using review-output-template.md
11. OFFER next action: "Refine again" or "Review complete"
```

**发现结构（与 ce:review-beta PR #348 对齐）：**

```
Envelope (per persona):
  reviewer:            Persona name (e.g., "coherence", "product-lens")
  findings:            Array of finding objects
  residual_risks:      Risks noticed but not confirmed as findings
  deferred_questions:  Questions that should be resolved in a later workflow stage

Finding object:
  title:               Short issue title (<=10 words)
  severity:            P0 / P1 / P2 / P3  (same scale as ce:review-beta)
  section:             Document section where issue appears (replaces file+line)
  why_it_matters:      Impact statement (what goes wrong if not addressed)
  autofix_class:       safe_auto / gated_auto / manual / advisory
  owner:               review-fixer / downstream-resolver / human / release
  requires_verification: Whether fix needs re-review
  suggested_fix:       Optional concrete fix (null if not obvious)
  confidence:          0.0-1.0 (calibrated per persona)
  evidence:            Quoted text from document (minimum 1)

Severity definitions (same as ce:review-beta):
  P0: Contradictions or gaps that would cause building the wrong thing. Must fix.
  P1: Significant gap likely hit during planning/implementation. Should fix.
  P2: Moderate issue with meaningful downside. Fix if straightforward.
  P3: Minor improvement. User's discretion.

Autofix classes (same enum as ce:review-beta for schema compatibility):
  safe_auto:  Terminology fix, formatting, cross-reference -- local and deterministic
  gated_auto: Restructure or edit that changes document meaning -- needs approval
  manual:     Strategic question requiring user judgment -- becomes residual work
  advisory:   Informational finding -- surface in report only

Orchestrator routing (document review simplification):
  The 4-class enum is preserved for schema compatibility with ce:review-beta,
  but the orchestrator routes as 2 buckets:
    safe_auto           -> apply automatically
    gated_auto + manual + advisory -> present to user
  The gated/manual/advisory distinction is blurry for documents (all need user
  judgment). Personas still classify precisely; the orchestrator collapses.
```

## 实现单元

- [x] **单元 1：创建常驻角色智能体**

**目标：** 创建在每次文档审查时运行的 coherence 和 feasibility 审查者智能体。

**需求：** R2

**依赖：** 无

**文件：**
- 创建：`plugins/compound-engineering/agents/review/coherence-reviewer.md`
- 创建：`plugins/compound-engineering/agents/review/feasibility-reviewer.md`

**方法：**
- 遵循现有的智能体结构：frontmatter（name、description、model: inherit）、示例块、角色定义、分析协议
- 每个智能体定义：角色身份、分析协议、置信度校准和抑制条件
- 智能体不定义自己的输出格式 -- 共享的 `references/findings-schema.json` 和 `references/subagent-template.md` 处理输出规范化（与 ce:review-beta PR #348 相同模式）

**coherence-reviewer：**
- 角色：阅读内部一致性的技术编辑
- 寻找：章节之间的矛盾、术语漂移（同一概念被不同名称称呼）、结构问题（逻辑上不通顺的章节）、读者会在解释上出现分歧的模糊性
- 置信度校准：HIGH（0.80+）= 文本中可证明的矛盾。MODERATE（0.60-0.79）= 可能但可以善意调和。低于 0.50 抑制。
- 抑制：风格偏好、缺失内容（其他角色处理）、实际上不是歧义的不精确、格式意见

**feasibility-reviewer：**
- 角色：评估提议方法是否能在现实中存活的系统架构师
- 寻找：与现有模式冲突的架构决策、没有备用计划的外部依赖、没有测量计划的性能需求、有缺陷的迁移策略、与已知约束不兼容的方法
- 吸收技术计划可实施性：实现者能阅读这个并开始编码吗？文件路径、接口和依赖是否足够具体？
- 以 "what already exists?" 检查开场：计划是否在提出新抽象之前承认了现有代码？
- 置信度校准：HIGH（0.80+）= 阻止方法的具体技术约束。MODERATE（0.60-0.79）= 约束可能但取决于文档中未给出的具体细节。
- 抑制：实现风格选择、测试策略细节、代码组织偏好、理论可扩展性担忧

**遵循的模式：**
- `plugins/compound-engineering/agents/review/code-simplicity-reviewer.md` 用于智能体结构和输出格式约定
- `plugins/compound-engineering/agents/review/architecture-strategist.md` 用于系统分析协议风格
- iterative-engineering 智能体用于置信度校准和抑制条件模式

**测试场景：**
- coherence-reviewer 识别出第 3 节声称 "no external dependencies" 但第 5 节提议调用外部 API 的计划
- coherence-reviewer 标记一份文档对同一概念交替使用 "pipeline" 和 "workflow"
- coherence-reviewer 不标记轻微的格式不一致（抑制条件生效）
- feasibility-reviewer 识别出 "sub-millisecond response time" 的需求而没有测量或缓存策略
- feasibility-reviewer 识别出计划提议构建自定义 auth 系统，而代码库已经有一个
- feasibility-reviewer 在计划未承认现有模式时提出 "what already exists?"
- 两个智能体都产生包含所有必需字段的发现（title、priority、section、confidence、evidence、action）

**验证：**
- 两个智能体都有有效的 frontmatter（name、description、model: inherit）
- 两个智能体都包含示例、角色定义、分析协议、置信度校准和抑制条件
- 智能体依赖共享的 findings-schema.json 进行输出规范化（没有每智能体输出格式）
- 抑制条件对每个角色的领域都是显式和合理的

---

- [x] **单元 2：创建条件角色智能体**

**目标：** 创建四个基于文档内容激活的条件角色智能体。

**需求：** R3

**依赖：** 单元 1（为了一致的智能体结构）

**文件：**
- 创建：`plugins/compound-engineering/agents/review/product-lens-reviewer.md`
- 创建：`plugins/compound-engineering/agents/review/design-lens-reviewer.md`
- 创建：`plugins/compound-engineering/agents/review/security-lens-reviewer.md`
- 创建：`plugins/compound-engineering/agents/review/scope-guardian-reviewer.md`

**方法：**
四个都使用单元 1 中建立的结构（frontmatter、示例、角色、协议、置信度校准、抑制条件）。输出规范化由共享引用文件处理。

**product-lens-reviewer：**
- 角色：评估计划是否解决了正确问题的高级产品负责人
- 以前提挑战开场：3 个诊断问题：
  1. 这是要解决的正确问题吗？不同的框架能否产生更简单或更有影响力的解决方案？
  2. 实际的用户/业务成果是什么？该计划是最直接的路径，还是在解决一个代理问题？
  3. 如果我们什么都不做会怎样？真实的痛点还是假设的？
- 评估：范围决策和优先级理由、实现替代方案（是否有更简单的路径？）、目标是否与需求相关联
- 置信度校准：HIGH（0.80+）= 具体文本表明 stated goal 和 proposed work 之间错位。MODERATE（0.60-0.79）= 可能但取决于业务上下文。
- 抑制：实现细节、技术细节、测量方法、风格

**design-lens-reviewer：**
- 角色：审查计划中缺失设计决策的高级产品设计师
- 使用 "rate 0-10 and describe what 10 looks like" 维度评分方法
- 评估设计维度：信息架构（用户首先/其次/第三看到什么？）、交互状态覆盖（加载、空、错误、成功、部分）、用户流程完整性、响应式/无障碍考虑
- 产生评分发现："Information architecture: 4/10 -- it's a 4 because [gap]. A 10 would have [what's needed]."
- AI 垃圾检查：标记会产生通用 AI 外观界面的计划（3 列功能网格、紫色渐变、彩色圆圈中的图标、统一圆角）
- 置信度校准：HIGH（0.80+）= 明显会导致 UX 问题的缺失状态或流程。MODERATE（0.60-0.79）= 设计差距存在但熟练设计师可以从上下文中解决。
- 抑制：后端实现细节、性能担忧、安全（其他角色处理）、业务战略

**security-lens-reviewer：**
- 角色：在计划级别评估威胁模型的安全架构师
- 评估：auth/authz 差距、数据暴露风险、API 表面漏洞、输入验证假设、secrets 管理、第三方信任边界、计划级别威胁模型完整性
- 与代码级别的 `security-sentinel` 智能体不同 -- 这审查的是 PLAN 是否考虑了安全，而不是 CODE 是否安全
- 置信度校准：HIGH（0.80+）= 计划显式引入攻击面而未提及缓解措施。MODERATE（0.60-0.79）= 安全担忧可能但计划可能隐式解决了它。
- 抑制：代码质量问题、性能、非安全架构、业务逻辑

**scope-guardian-reviewer：**
- 角色：审查范围决策对齐性的产品经理，加上评估复杂性是否物有所值的怀疑者
- 以 "what already exists?" 检查开场：(1) 什么现有代码/模式已经解决了子问题？(2) 对于 stated goal，最小变更集是什么？(3) 复杂性检查 -- 如果计划触及许多文件或引入许多新抽象，这是否合理？
- 挑战：范围大小相对于 stated goals、不必要的复杂性、过早抽象、需求之前的框架、优先级依赖冲突（例如，核心功能依赖于 nice-to-have）、被需求违反的范围边界、与需求脱节的目标
- 完整性原则检查：计划是否在完整版本成本不高的地方走捷径？
- 置信度校准：HIGH（0.80+）= 可以指出具体文本显示范围冲突或不合理的复杂性。MODERATE（0.60-0.79）= 错位可能但取决于解释。
- 抑制：实现风格选择、优先级偏好（其他角色处理）、缺失需求（coherence 处理）、业务战略

**遵循的模式：**
- 单元 1 智能体保持一致结构
- `plugins/compound-engineering/agents/review/security-sentinel.md` 用于安全分析风格（计划级别适配）

**测试场景：**
- product-lens-reviewer 挑战一个计划，该计划为 "improve user onboarding" 的目标构建了一个复杂的管理仪表板
- product-lens-reviewer 将其开场发现作为前提挑战产生
- design-lens-reviewer 将用户流程评为 6/10 并描述 10 的样子，包含具体的缺失状态
- design-lens-reviewer 标记描述 "a modern card-based dashboard layout" 的计划为 AI 垃圾风险
- security-lens-reviewer 标记一个添加公共 API 端点而未提及 auth 或速率限制的计划
- security-lens-reviewer 不标记代码质量问题（抑制条件生效）
- scope-guardian-reviewer 识别出一个有 12 个实现单元的计划，而 4 个就能交付核心价值
- scope-guardian-reviewer 识别出计划提议了一个自定义解决方案，而现有框架就能工作
- 四个智能体都产生包含所有必需字段的发现

**验证：**
- 四个智能体都有有效的 frontmatter，并遵循与单元 1 相同的结构
- product-lens-reviewer 包含 3 个问题的前提挑战
- design-lens-reviewer 包含 "rate 0-10, describe what 10 looks like" 评估模式
- scope-guardian-reviewer 包含 "what already exists?" 开场检查
- 所有智能体都定义了置信度校准和抑制条件
- 所有智能体都依赖共享的 findings-schema.json 进行输出规范化

---

- [x] **单元 3：用角色流水线重写 document-review skill**

**目标：** 将当前的单声道 document-review SKILL.md 替换为角色流水线编排器。

**需求：** R1、R4、R5、R6、R7、R8

**依赖：** 单元 1、单元 2

**文件：**
- 修改：`plugins/compound-engineering/skills/document-review/SKILL.md`
- 创建：`plugins/compound-engineering/skills/document-review/references/findings-schema.json`
- 创建：`plugins/compound-engineering/skills/document-review/references/subagent-template.md`
- 创建：`plugins/compound-engineering/skills/document-review/references/review-output-template.md`

**方法：**

**引用文件（与 ce:review-beta PR #348 机制对齐）：**
- `findings-schema.json`：所有角色智能体必须符合的 JSON 模式。与 ce:review-beta 结构相同，带文档特定替换：`section` 替换 `file`+`line`，`deferred_questions` 替换 `testing_gaps`，删除 `pre_existing`。严重度、autofix_class、owner 的枚举相同。
- `subagent-template.md`：带变量槽的共享提示词模板（{persona_file}、{schema}、{document_content}、{document_path}、{document_type}）。规则："Return ONLY valid JSON matching the schema"、低于置信度阈值抑制、每个发现都需要证据。从 ce:review-beta 的模板适配为文档上下文而非 diff 上下文。
- `review-output-template.md`：综合输出的 markdown 模板。按严重度（P0-P3）分组发现，用竖线分隔的表格包含 section、issue、reviewer、confidence 和 route（autofix_class -> owner）。从 ce:review-beta 的模板适配为 section 而非 file:line。

重写后的 skill 有以下阶段：

**第 1 阶段 -- 获取和分析文档：**
- 与当前相同的入口点：接受路径或在 `docs/brainstorms/` 或 `docs/plans/` 中找到最近的文档
- 读取文档
- 分类文档类型：需求文档（来自 brainstorms/）或计划（来自 plans/）
- 分析内容以寻找条件角色激活信号：
  - product-lens：面向用户的功能、市场声明、范围决策、优先级语言、以用户/客户为中心的需求
  - design-lens：UI/UX 引用、前端组件、用户流程、线框图、屏幕/页面/视图提及
  - security-lens：auth/authorization 提及、API 端点、数据处理、支付、token、凭证、加密
  - scope-guardian：多个优先级层级（P0/P1/P2）、大量需求（>8）、stretch goals、nice-to-haves、看起来不对齐的范围边界语言

**第 2 阶段 -- 宣布和分派角色：**
- 宣布审查团队及每个条件角色的理由（例如，"scope-guardian-reviewer -- plan has 12 requirements across 3 priority levels"）
- 构建智能体列表：始终 coherence-reviewer + feasibility-reviewer，加上激活的条件智能体
- 通过 Task 工具使用完全限定名称（`compound-engineering:review:<name>`）并行分派所有智能体
- 向每个智能体传递：文档内容、文档路径、文档类型（requirements vs plan）和结构化输出模式
- 每个智能体接收完整文档 -- 不要拆分成章节

**第 3 阶段 -- 综合发现：**
综合流水线（顺序很重要）：
1. **验证**：检查每个智能体输出的结构是否符合 findings-schema.json。删除格式错误的发现，但在覆盖部分记录该智能体名称。
2. **置信度门槛**：抑制低于 0.50 置信度的发现。将它们存储为残余关注。
3. **去重**：使用 `normalize(section) + normalize(title)` 为每个发现生成指纹。当指纹匹配时：保留最高严重度、最高置信度、合并证据、记录所有同意的审查者。
4. **提升残余关注**：扫描残余关注，寻找与来自其他审查者的现有发现重叠，或具体的阻塞风险。以 P2 和置信度 0.55-0.65 提升为发现。
5. **解决矛盾**：当角色在同一章节上意见不一致时（例如，scope-guardian 说删减，coherence 说保留以维持叙述流畅），创建一个综合发现，呈现两种观点，autofix_class 为 `manual`，owner 为 `human` -- 让用户决定。
6. **按 autofix_class 路由**：`safe_auto` -> 立即应用。其他一切（`gated_auto`、`manual`、`advisory`）-> 呈现给用户。角色精确分类；编排器坍缩为 2 个桶。
7. **排序**：P0 -> P1 -> P2 -> P3，然后按置信度（降序），然后按文档顺序。

**第 4 阶段 -- 应用和呈现：**
- 将 `safe_auto` 修复内联应用到文档（单次遍历）
- 向用户呈现所有其他发现（`gated_auto`、`manual`、`advisory`），按严重度分组
- 显示简短摘要：N 个自动修复已应用，M 个发现待考虑
- 显示覆盖：哪些角色运行了，任何被抑制/残余的计数
- 使用 review-output-template.md 格式进行一致的呈现

**第 5 阶段 -- 下一步操作：**
- 当可用时使用平台的阻塞问题工具（Claude Code 中的 AskUserQuestion、Codex 中的 request_user_input、Gemini 中的 ask_user）。否则呈现编号选项并等待。
- 提供："Refine again" 或 "Review complete"
- 2 次细化遍历后推荐完成（继承自当前行为）
- "Review complete" 作为调用者的终端信号

**流水线模式：** 从自动化工作流调用时，自动修复静默运行。战略性问题仍然被浮出水面（调用 skill 决定是呈现它们还是转换为假设）。

**受保护的产物：** 继承自 ce:review -- 永远不要标记 `docs/brainstorms/`、`docs/plans/` 或 `docs/solutions/` 文件进行删除。在综合过程中丢弃任何此类发现。

**不应做什么部分：** 继承当前的护栏：
- 不要重写整个文档
- 不要添加用户未讨论的新需求
- 不要创建单独的审查文件或元数据部分
- 不要过度工程化或增加复杂性
- 不要添加头脑风暴/计划中未讨论的新章节

**综合的冲突解决规则：**
- 当 coherence 说 "keep for consistency" 而 scope-guardian 说 "cut for simplicity" -> 综合发现，autofix_class: manual，owner: human
- 当 feasibility 说 "this is impossible" 而 product-lens 说 "this is essential" -> P1 发现，autofix_class: manual，owner: human，框定为权衡
- 当多个角色标记同一问题时 -> 合并为单一发现，记录共识，提高置信度
- 当一个角色的残余关注与另一个角色的发现匹配时 -> 提升该关注，记录证实

**遵循的模式：**
- `plugins/compound-engineering/skills/ce-review/SKILL.md` 用于智能体分派和综合模式
- 当前的 `document-review/SKILL.md` 用于入口点、迭代指导和 "What NOT to Do" 护栏
- iterative-engineering `plan-review/SKILL.md` 用于综合流水线排序和指纹去重

**测试场景：**
- 后端重构计划仅触发 coherence + feasibility（没有条件角色）
- 提及 "user authentication flow" 的计划触发 coherence + feasibility + security-lens
- 带有 UI 模型和 15 个需求的计划触发所有 6 个角色
- `safe_auto` 发现正确更新术语不一致，无需用户批准
- `gated_auto` 发现呈现给用户（不自动应用），即使有 suggested_fix
- 矛盾发现（scope-guardian vs coherence）作为综合 manual 发现呈现，而不是两个单独的发现
- 当一个角色的发现被另一个角色证实时，该角色的残余关注被提升
- 低于 0.50 置信度的发现被抑制（不向用户显示）
- 来自两个角色的重复发现合并为一个，包含两个审查者名称
- "Review complete" 信号在调用者上下文中正常工作
- 第二次细化遍历推荐完成
- 受保护的产物不被标记删除

**验证：**
- Skill 有有效的 frontmatter（name: document-review，description 更新为反映角色流水线）
- 所有智能体引用使用完全限定命名空间（`compound-engineering:review:<name>`）
- 入口点与当前 skill 匹配（路径或自动查找）
- 终端信号 "Review complete" 保留
- 条件角色选择逻辑集中在 skill 中
- 综合流水线遵循正确的顺序（验证 -> 门槛 -> 去重 -> 提升 -> 解决 -> 路由 -> 排序）
- 引用文件存在：findings-schema.json、subagent-template.md、review-output-template.md
- 包含跨平台指导（平台问题工具带回退）
- 受保护产物部分存在

---

- [x] **单元 4：更新 README 并验证**

**目标：** 更新插件文档以反映新的智能体和修订后的 skill。

**需求：** R1、R7

**依赖：** 单元 1、单元 2、单元 3

**文件：**
- 修改：`plugins/compound-engineering/README.md`

**方法：**
- 在 README.md 的 Review 表中添加 6 个新智能体（coherence-reviewer、design-lens-reviewer、feasibility-reviewer、product-lens-reviewer、scope-guardian-reviewer、security-lens-reviewer）
- 将智能体计数从 "25+" 更新为 "31+"（或添加 6 个后的适当计数）
- 如果存在，更新 skills 表中的 document-review 描述
- 运行 `bun run release:validate` 验证一致性

**遵循的模式：**
- 现有的 README.md 表格格式
- Review 智能体表内的字母顺序

**测试场景：**
- 所有 6 个新智能体都出现在 README Review 表中
- 智能体计数准确
- `bun run release:validate` 通过

**验证：**
- README 智能体计数与实际的智能体文件计数匹配
- 所有新智能体都列出并带有准确的描述
- release:validate 无错误通过

## 全系统影响

- **交互图：** document-review 被 4 个 skill（ce-brainstorm、ce-plan、ce-plan-beta、deepen-plan-beta）调用。"Review complete" 合约被保留，因此不需要调用者变更。
- **错误传播：** 如果角色智能体在并行分派期间失败或超时，编排器应继续使用已完成智能体的发现。不要让整个审查因单个智能体失败而阻塞。在覆盖部分记录失败的智能体。
- **状态生命周期风险：** 无 -- 角色是只读的。只有编排器修改文档，在单次自动修复遍历中。
- **API 表面一致性：** Skill 名称（`document-review`）和终端信号（"Review complete"）保持不变。调用者没有破坏性变更。
- **集成覆盖：** 验证该 skill 在独立调用和从每个 4 个调用者上下文调用时都能工作。
- **发现噪音风险：** 最多 6 个角色，总发现数可能很高。置信度门槛（抑制低于 0.50）、去重（指纹匹配）和抑制条件（每角色）是控制噪音的三种机制。如果发现仍然太吵，收紧置信度门槛或添加抑制条件。

## 风险与依赖

- **智能体分派限制：** ce:review 在 >5 个智能体时自动切换到串行模式。这里的最大分派是 6（2 个常驻 + 4 个条件）。如果所有 6 个都激活，编排器仍应使用并行分派，因为这些是读取单个文档的轻量级文档审查者，而不是扫描代码库的代码分析器。在 skill 中记录此决策。
- **矛盾发现：** 综合阶段必须显式处理冲突的角色发现。初始实现应倾向于呈现矛盾（两种观点作为综合发现），而不是自动解决它们。即使稍微更嘈杂，这也保留了价值。
- **完全激活时的发现量：** 当所有 6 个角色在大型文档上激活时，去重前的总发现数可能超过 20-30。综合流水线（置信度门槛 + 去重 + 抑制条件）应将其减少到可管理的集合。如果没有，第一个要拉的杠杆是收紧每角色的抑制条件。
- **角色提示词质量：** 智能体的好坏取决于它们的提示词。已建立的审查模式和 iterative-engineering 参考提供了经过实战检验的材料，但 compound-engineering 版本将是新的，可能需要迭代。计划在初始实现后进行 1-2 轮提示词细化。

## 来源与参考

- **原始文档：** [docs/brainstorms/2026-03-23-plan-review-personas-requirements.md](docs/brainstorms/2026-03-23-plan-review-personas-requirements.md)
- 相关代码：`plugins/compound-engineering/skills/ce-review/SKILL.md`（多智能体编排模式）
- 相关代码：`plugins/compound-engineering/skills/document-review/SKILL.md`（要替换的当前实现）
- 相关代码：`plugins/compound-engineering/agents/review/`（智能体结构参考）
- 相关模式：iterative-engineering `skills/plan-review/SKILL.md`（综合流水线、发现模式、子智能体模板）
- 相关模式：iterative-engineering `agents/coherence-reviewer.md`、`feasibility-reviewer.md`、`scope-guardian-reviewer.md`、`prd-reviewer.md`、`tech-plan-reviewer.md`、`skeptic-reviewer.md`（角色提示词设计、置信度校准、抑制条件）
- 相关学习：`docs/solutions/skill-design/compound-refresh-skill-improvements.md`（子智能体设计模式）
- 相关学习：`docs/solutions/skill-design/claude-permissions-optimizer-classification-fix.md`（流水线排序、分类正确性）
