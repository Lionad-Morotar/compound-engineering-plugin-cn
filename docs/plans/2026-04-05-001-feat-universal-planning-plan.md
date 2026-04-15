---
title: "feat: 为非软件任务添加通用规划支持"
type: feat
status: completed
date: 2026-04-05
origin: docs/brainstorms/2026-04-05-universal-planning-requirements.md
---

# feat: 为非软件任务添加通用规划支持

## 概述

ce:plan 目前对非软件任务进行自我限制，因为其描述、触发短语和工作流阶段都是软件特定的。本计划在 Phase 0 添加一个检测桩，早期识别非软件任务并将其路由到专门的参考文件（`references/universal-planning.md`），该文件包含一个领域无关的规划工作流。软件路径完全不变。

## 问题框架

用户在任何多步骤规划时都会使用 `/ce:plan`——旅行行程、学习计划、团队团建。模型会拒绝，因为 ce:plan 的语言信号表明仅限软件使用。结构化思考（模糊性评估、研究、排序、依赖关系）是领域无关的；只有当前实现是软件特定的。（参见来源：`docs/brainstorms/2026-04-05-universal-planning-requirements.md`）

## 需求追溯

- R1. 更新 ce:plan YAML 描述和触发短语以支持非软件规划
- R2. 在 Phase 0 早期检测非软件任务
- R3. 错误策略：不确定时默认为软件，模糊时询问
- R4. 验证 ce:brainstorm 不进行自我限制（已确认：不会 — 无需更改）
- R5. 非软件路径加载 `references/universal-planning.md`，跳过 Phases 0.2 到 5.1（所有软件特定阶段）
- R6. 规划前进行模糊性评估
- R7. 聚焦的内联问答（约 3 个问题指南）
- R8. 质量原则指导输出，而非模板
- R9. 网络研究能力（Phase 2 扩展 — 不在本计划中）
- R10. 本地文件交互（Phase 2 扩展 — 不在本计划中）
- R11. 参考文件提取以管理 token 成本
- R12. 对软件用户的 token 成本增加可忽略不计

## 范围边界

- 软件规划路径**不修改** — Phases 0.2-5.4 零变更
- ce:brainstorm **不修改** — 已验证领域无关，无自我限制
- ce:work **不修改** — 保持仅限软件
- R9（网络研究）和 R10（本地文件）推迟到 Phase 2 扩展
- 无领域特定模板 — 仅质量原则
- Pipeline 模式（LFG/SLFG）：非软件任务产生停止消息，而非计划

## 背景与研究

### 相关代码与模式

- `plugins/compound-engineering/skills/ce-plan/SKILL.md` — 688 行的 skill，分阶段工作流（0.1-5.4）。检测插入在 Phase 0.1b（恢复之后、需求文档搜索之前）。
- `plugins/compound-engineering/skills/ce-plan/references/` — 通过反引号路径加载的现有参考文件：`deepening-workflow.md`（Phase 5.3）、`plan-handoff.md`（Phase 5.4）、`visual-communication.md`（Phase 4.4）。模式："read `references/<file>.md` for [what it contains]"
- `plugins/compound-engineering/skills/ce-brainstorm/SKILL.md` — 描述是领域无关的（"通过协作对话探索需求和方法"）。不进行自我限制。
- `plugins/compound-engineering/skills/lfg/SKILL.md` — pipeline 门控在第 2 步："Verify that the ce:plan workflow produced a plan file in `docs/plans/`. If no plan file was created, run `/ce:plan $ARGUMENTS` again." 必须优雅处理非软件情况。
- `plugins/compound-engineering/skills/slfg/SKILL.md` — 类似 pipeline，第 2 步记录 `docs/plans/` 中的计划路径。

### 机构经验

- `docs/solutions/skill-design/beta-skills-framework.md` — 由于指令混合风险，单 SKILL.md 中的配置驱动路由被拒绝。我们的方法（早期检测桩分支到参考文件）是推荐模式："clear, early context-detection phase that sets the mode before instructions diverge."
- `docs/solutions/skill-design/compound-refresh-skill-improvements.md` — 上下文的自动检测来切换模式不可靠；显式参数更安全。通过 R3 错误策略缓解（默认软件，不确定时询问）。已知权衡，值得监控。
- `docs/solutions/skill-design/research-agent-pipeline-separation-2026-04-05.md` — 不要为非软件任务完全跳过研究；用替代而非移除。核心路径将研究推迟到 Phase 2 扩展。
- `docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md` — 对条件行为使用显式状态检查，而非散文描述的折中。检测使用结构化信号列表，而非模糊指令。

## 关键技术决策

- **检测作为显式状态检查，而非散文**：检测使用枚举的软件信号（代码引用、编程语言、API 等）并根据存在/不存在进行分类，而非模糊的启发式匹配。这遵循状态机经验。
- **参考文件提取合理**：非软件工作流约有 80-100 行完全不同的阶段指令。这超过了 Plugin AGENTS.md 合规检查表中 "~20% skill 内容，条件性" 的提取阈值。
- **自包含参考文件**：`references/universal-planning.md` 自行处理写入和交接，而非重用 Phase 5.2 和 plan-handoff.md，因为交接选项差异很大（无 ce:work、无 issue 创建、用户选择的文件位置）。这重复了约 8 行 Proof 上传逻辑和文件写入步骤。可接受的权衡：自包含比条件注释贯穿软件阶段更易于维护。
- **Pipeline 模式停止信号**：在 pipeline 模式中，检测输出清晰消息并停止。LFG/SLFG 获得一行补充以优雅处理，而非重试。
- **不修改 ce:brainstorm**：已验证领域无关。非软件任务上的仓库扫描浪费是可接受的——优化它是另一个问题。

## 待解决问题

### 计划期间已解决

- **检测启发式方法**：使用显式信号列表（软件：代码/仓库/语言/API/数据库/测试引用；非软件：明显非软件领域 + 无软件信号）。不确定时默认软件。
- **质量原则**：可操作的步骤、按依赖排序、时间感知、资源识别、应急感知、适当详细、领域适当的格式。
- **ce:brainstorm 自我限制**：已确认领域无关。无需更改。
- **LFG/SLFG 契约**：ce:plan 输出停止消息；LFG/SLFG 获得注意以优雅处理非软件情况。
- **计划文件位置**：通过提示词由用户选择（如果存在则为 docs/plans/、CWD、/tmp 或自定义）。

### 推迟到实现阶段

- **确切的检测措辞**：信号列表已定义，但确切措辞将在实现期间细化以避免指令混合。
- **质量原则有效性**：在对多样化非软件提示词进行手动测试后可能需要调整。
- **研究选择加入 UX（Phase 2 扩展）**：当非软件路径判断外部研究会改进计划时，在调度前提示用户——不要自动研究。这保持 token 成本在用户控制之下。表述为："I think researching [topics] would improve this plan. Want me to look into it?"
- **Haiku 模型用于研究智能体（Phase 2 扩展）**：在 Claude Code 中运行时，使用 `model: "haiku"` 调度网络研究子智能体。网络搜索和结果综合不需要 Opus 级别的推理。这显著减少了 Anthropic 多智能体研究系统模式中记录的 15 倍 token 开销。Agent 工具的 `model` 参数直接支持这一点。
- **研究分解模式（Phase 2 扩展）**：根据 Anthropic 的多智能体研究发现，将规划目标分解为 2-5 个独立研究问题并调度并行网络搜索，而非顺序查询。根据任务复杂度调整研究深度（简单任务 0 次搜索，中等 2-3 次，复杂 5+ 次）。从广泛查询开始，根据发现结果缩小范围。

## 实现单元

- [ ] **单元 1：更新 ce:plan YAML frontmatter**

**目标：** 更新 skill 描述和参数提示，以包含非软件规划触发词，使模型将非软件请求路由到 ce:plan。

**需求：** R1

**依赖：** 无

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-plan/SKILL.md`（第 1-4 行，YAML frontmatter）

**方法：**
- 更新 `description` 以包含非软件规划触发词。保持软件触发词不变；并排添加非软件触发词。
- **与 ce:brainstorm 的路由边界**：ce:plan 用于将已决定的任务结构化为可执行的计划；ce:brainstorm 用于在不确定时探索该做什么。在触发短语中包含这种区分——例如，ce:plan 触发 "plan this"、"break this down"、"create a plan for [specific goal]"；ce:brainstorm 触发 "help me think through"、"what should we build"、"I'm not sure about scope."
- 更新 `argument-hint` 以包含非软件示例。
- 保持描述简洁——避免过于宽泛导致模型过度路由到 ce:plan。在适当位置包含负面信号（例如，"for exploratory or ambiguous requests, prefer ce:brainstorm first" — 已存在，保留）。

**遵循模式：**
- ce:brainstorm 的描述风格：领域无关的框架配合特定触发短语

**测试场景：**
- 正常路径：`/ce:plan a 3 day trip to Disney World` 触发 ce:plan（以前不会）
- 正常路径：`/ce:plan plan the auth refactor` 仍然触发 ce:plan（无回归）
- 边界情况：对话式 "help me plan my team offsite" — 模型应将 ce:plan 视为候选（不只是 ce:brainstorm）

**验证：**
- 描述包含软件和非软件触发短语
- Argument-hint 包含非软件示例

---

- [ ] **单元 2：向 ce:plan SKILL.md 添加检测桩**

**目标：** 在恢复检查（0.1）之后、需求文档搜索（0.2）之前插入非软件检测阶段（0.1b），对任务进行分类并在适当时分支到非软件路径。

**需求：** R2、R3、R11、R12、pipeline 范围边界

**依赖：** 单元 3（参考文件必须存在才能使检测桩在测试中运行，尽管 SKILL.md 编辑可以先写）

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-plan/SKILL.md`（在 Phase 0.1 之后插入新节，约第 75 行）

**方法：**
- 新节 `#### 0.1b Detect Non-Software Task` 放置在 Phase 0.1（恢复）和 Phase 0.2（查找上游需求文档）之间
- **恢复/deepen 交互**：如果 Phase 0.1 识别出现有计划 frontmatter 中有 `domain: non-software`，则路由到 `references/universal-planning.md` 进行编辑/deepen，而非短路到 Phase 5.3。`domain` frontmatter 字段是权威信号，不是对用户输入的重新分类。
- 将软件信号和非软件信号枚举为显式列表（来自经验的状态机模式）。**区分任务类型与主题领域**：信号是"该任务是否涉及构建/修改/架构软件"而非"该任务是否提到软件主题"。关于 Rust 的学习指南是非软件的；Rust 库重构是软件的。
- 交互模式下检测到非软件时：指示读取 `references/universal-planning.md` 并遵循该工作流，跳过所有后续软件阶段
- pipeline 模式下检测到非软件时：输出停止消息说明 LFG/SLFG 不支持非软件，并停止。使用与 Phases 5.2/5.3 相同的 pipeline 检测模式："If invoked from an automated workflow such as LFG, SLFG, or any disable-model-invocation context."
- 不确定时：默认走软件路径，或真正模糊时询问用户
- 目标：约 20-25 行 SKILL.md 内容（因恢复处理和任务与主题区分而稍大）

**遵循模式：**
- 现有参考文件加载模式："read `references/deepening-workflow.md` for..."（ce:plan SKILL.md 第 681 行）
- `docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md` 中的状态机检测模式

**测试场景：**
- 正常路径："plan a 3 day Disney trip" → 检测到非软件，加载参考文件
- 正常路径："plan the database migration for multi-tenancy" → 检测到软件，继续正常流程
- 边界情况："plan a migration" 无其他上下文 → 不确定，询问用户或默认软件
- 边界情况："create a study guide for learning Rust" → 尽管提到编程语言，但任务是非软件的。任务是制作教育内容，而非构建/修改软件。应路由到非软件路径。
- 边界情况："refactor the Rust authentication module" → 软件任务。任务涉及修改代码。
- 错误路径：Pipeline 模式 + 非软件任务 → 输出停止消息，不写入计划文件
- 集成：检测桩后的软件任务 → Phases 0.2-5.4 与以前完全一致（无回归）

**验证：**
- 软件任务通过检测时行为零变化
- 非软件任务路由到 `references/universal-planning.md`
- Pipeline 模式 + 非软件产生停止消息
- 检测桩约 15-20 行（R12 要求的可忽略 token 成本）

---

- [ ] **单元 3：创建 `references/universal-planning.md`**

**目标：** 编写替代软件特定阶段的非软件规划工作流。包含模糊性评估、聚焦问答、质量原则、文件位置提示和交接。

**需求：** R5、R6、R7、R8

**依赖：** 单元 2（检测桩引用此文件）

**文件：**
- 创建：`plugins/compound-engineering/skills/ce-plan/references/universal-planning.md`

**方法：**
- 包含 5 个步骤的自包含工作流：(1) 评估模糊性，(2) 如需要则进行聚焦问答，(3) 使用质量原则构建计划，(4) 提示文件位置，(5) 写入文件并呈现交接选项。研究能力（R9）在实现时添加到 Phase 2 — v1 中无占位步骤。
- 内联定义质量原则：可操作的步骤、按依赖排序、时间感知、资源识别、应急感知、适当详细、领域适当的格式、研究感知（当模型缺乏领域知识时，提供在规划前进行研究的选项——先提示用户，不要自动研究）
- 文件位置提示：docs/plans/（如果存在）、CWD、/tmp 或自定义路径。使用平台的问题工具。
- 交接选项：在编辑器中打开、分享到 Proof、完成。无 ce:work（仅限软件）或 issue 创建。
- 非软件计划的 frontmatter：`title`、`status`、`date` 和 `domain: non-software`。省略 `type`、`origin`、`deepened`。`domain` 字段作为恢复/deepen 流程和下游消费者（LFG 门控、ce:work）识别非软件计划的标记。
- 文件名约定：`YYYY-MM-DD-<descriptive-name>-plan.md`（无序号或类型前缀）
- 目标：约 80-100 行
- 遵循跨平台交互规则：使用 "the platform's question tool" 并给出命名示例

**遵循模式：**
- ce:plan 中的现有参考文件（`deepening-workflow.md`、`plan-handoff.md`）——头部注释说明何时/为何加载该文件
- Plugin AGENTS.md 合规检查表中的跨平台问题工具引用
- 任何未来子参考使用反引号路径引用

**测试场景：**
- 正常路径：明确请求（"plan a 3 day Disney trip with 2 kids ages 11 and 13"）→ 跳过问答，生成结构化行程式计划
- 正常路径：模糊请求（"plan my team offsite"）→ 询问 1-3 个澄清问题，然后生成活动式计划
- 正常路径：文件位置提示仅在目录存在时显示 docs/plans/；不存在时回退到 CWD/tmp/custom
- 边界情况：非常简单请求（"plan dinner tonight"）→ 最小计划，适当简短
- 边界情况：复杂请求（"plan a 3-month study curriculum for the GRE"）→ 包含阶段、资源、里程碑的详细计划
- 集成：交接选项**不包含** ce:work 或 issue 创建

**验证：**
- 非软件任务生成领域适当的结构化计划（非软件计划模板）
- 问答仅在需要时触发，最多约 3 个问题
- 文件写入用户选择的位置
- 交接选项适合非软件场景

---

- [ ] **单元 4：更新 LFG/SLFG pipeline 处理**

**目标：** 向 LFG 和 SLFG skills 添加一行说明，使它们能优雅处理非软件检测，而非无限重试。

**需求：** Pipeline 范围边界

**依赖：** 单元 2（检测桩产生停止消息）

**文件：**
- 修改：`plugins/compound-engineering/skills/lfg/SKILL.md`（第 14 行之后，ce:plan 门控）
- 修改：`plugins/compound-engineering/skills/slfg/SKILL.md`（第 13 行之后，ce:plan 步骤）

**方法：**
- 将 LFG 门控重写为显式的 3 分支状态检查（而非附加到现有门控的 advisory note）："If ce:plan produced a plan file in `docs/plans/`, proceed. If ce:plan reported the task is non-software and stopped, stop the pipeline and inform the user that LFG requires software tasks. Otherwise, run `/ce:plan $ARGUMENTS` again."
- 非软件分支必须出现在重试分支之前，以便优先处理。
- SLFG 第 2 步进行类似重写。
- 每项保持 2-3 句的更改量。

**遵循模式：**
- LFG/SLFG 中现有的门控语言风格

**测试场景：**
- 正常路径：软件任务 → LFG 正常继续（无回归）
- 错误路径：LFG 中的非软件任务 → ce:plan 输出停止消息 → LFG 优雅停止而非重试

**测试预期：无** — LFG/SLFG 是通过手动调用测试的编排 skills，无自动化测试。

**验证：**
- LFG 在 ce:plan 报告非软件时不重试
- SLFG 在 ce:plan 报告非软件时不重试

---

- [ ] **单元 5：验证并更新文档**

**目标：** 验证 ce:brainstorm 不需要更改（R4），如需要则更新 README 组件描述，运行发布验证。

**需求：** R4

**依赖：** 单元 1-4

**文件：**
- 读取（验证）：`plugins/compound-engineering/skills/ce-brainstorm/SKILL.md`
- 可能修改：`plugins/compound-engineering/README.md`（如果 skill 描述需要更新）

**方法：**
- 手动测试 ce:brainstorm 使用非软件提示词以验证它不拒绝
- 检查 README 组件表是否需要更新 ce:plan 的描述
- 运行 `bun run release:validate` 以确保插件一致性

**测试场景：**
- 正常路径：ce:brainstorm 接受 "plan my team offsite" 而不拒绝
- 集成：`bun run release:validate` 通过

**验证：**
- ce:brainstorm 已确认领域无关（无需更改）
- release:validate 通过
- README 准确反映 ce:plan 的扩展能力

## 系统级影响

- **交互图：** ce:plan 检测桩在每次调用时触发。非软件检测路由到 `references/universal-planning.md`。LFG/SLFG 获得非软件的优雅停止。ce:brainstorm 不变。
- **错误传播：** 检测不确定性 → 询问用户 → 用户回答 → 正确路径。检测假阴性（非软件 → 软件路径）→ 现有拒绝行为（现状，不会更糟）。检测假阳性（软件 → 非软件路径）→ 断开的计划（通过默认软件来缓解）。
- **状态生命周期风险：** 无。检测是无状态的；它在每次调用开始时运行一次。
- **API 表面一致性：** ce:plan 的描述变更影响所有平台（Claude Code、Codex、Gemini）如何路由到该 skill。转换器按原样复制 SKILL.md 作为 skills，因此无需转换器更改。
- **集成覆盖：** 需要手动测试 — 本仓库中无自动化 skill 行为测试。
- **不变量：** 整个软件规划工作流（Phases 0.2-5.4）未被触及。所有现有计划、deepen 流程和软件任务的 pipeline 行为均不变。

## 风险与依赖

| 风险 | 缓解措施 |
|------|------------|
| 检测自动分类不可靠（根据经验） | R3 错误策略：默认软件，不确定时询问。发布后监控假阳性率。 |
| 描述变宽导致过度路由到 ce:plan | 保持非软件触发词具体（"events, study plans"）而非通用（"any task"）。包含负面信号（"for simple questions, ask directly"）。 |
| 无模板时非软件计划质量参差不齐 | 质量原则提供护栏。发布前用多样化提示词进行手动测试。根据输出质量迭代原则。 |
| 若未处理停止消息则 LFG 重试循环 | 单元 4 添加显式处理。测试 pipeline 路径。 |

## 文档/运维说明

- 如果表项提到仅限软件规划，则更新 `plugins/compound-engineering/README.md` 中 ce:plan 的 skill 描述
- 无需 changelog 条目（由发布自动化处理）
- 无需版本提升（根据 Plugin AGENTS.md 贡献者规则）

## 来源与参考

- **来源文档：** `docs/brainstorms/2026-04-05-universal-planning-requirements.md`
- 相关代码：`plugins/compound-engineering/skills/ce-plan/SKILL.md`、`plugins/compound-engineering/skills/ce-brainstorm/SKILL.md`、`plugins/compound-engineering/skills/lfg/SKILL.md`、`plugins/compound-engineering/skills/slfg/SKILL.md`
- 相关 issue：[#517](https://github.com/EveryInc/compound-engineering-plugin/issues/517)
- 相关经验：`docs/solutions/skill-design/beta-skills-framework.md`、`docs/solutions/skill-design/compound-refresh-skill-improvements.md`、`docs/solutions/skill-design/git-workflow-skills-need-explicit-state-machines-2026-03-27.md`
