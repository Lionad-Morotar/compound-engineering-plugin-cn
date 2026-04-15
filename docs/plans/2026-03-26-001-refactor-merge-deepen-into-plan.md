---
title: "refactor: 将 deepen-plan 合并到 ce:plan 中作为自动置信度检查"
type: refactor
status: completed
date: 2026-03-26
origin: docs/brainstorms/2026-03-26-merge-deepen-into-plan-requirements.md
---

# 将 deepen-plan 合并到 ce:plan 中作为自动置信度检查

## 概述

将 deepen-plan skill 的置信度缺口评估和有针对性的研究智能体派发吸收到 ce:plan 中，作为自动写入后阶段。移除 deepen-plan 作为独立 skill。用户不再决定是否需要深化 —— 智能体评估并报告它正在强化的内容。

## 问题框架

ce:plan 和 deepen-plan skill 形成一个顺序工作流，其中用户被提供一个选择（"想要深化吗？"），但他们并不比智能体更能评估这个选择。当 deepen-plan 运行时，它已经自动门控（跳过轻量级，在行动前评分置信度缺口）。用户决策增加了摩擦而没有增加价值。（参见来源：docs/brainstorms/2026-03-26-merge-deepen-into-plan-requirements.md）

## 需求追溯

- R1. ce:plan 在初始计划写入后自动评估并深化自己的输出，无需请求用户批准
- R2. 当深化运行时，ce:plan 报告它正在强化哪些部分以及为什么（透明而不需要决策）
- R3. 除非检测到高风险主题，否则对轻量级计划跳过深化
- R4. 对于标准和深度计划，ce:plan 使用清单优先、风险加权评分来评分置信度缺口；如果没有缺口超过阈值，报告 "confidence check passed" 并继续
- R5. 当发现缺口时，ce:plan 派发有针对性的研究智能体来仅强化薄弱部分
- R6. deepen-plan 作为独立命令被移除；重新深化通过 ce:plan 的恢复模式处理，使用相同的置信度缺口评估（不会强制深化，除非用户明确要求）
- R7. "Run deepen-plan" 生成后选项被移除；生成后选项变得更简单

## 范围边界

- 这不改变深化的作用 —— 只改变它所在的位置和由谁决定运行它
- deepen-plan 的单独文件 `-deepened` 选项被删除 —— ce:plan 始终原地写入，自动深化没有理由创建单独文件
- 置信度评分清单、智能体映射表和合成规则从 deepen-plan 移植，而非重写
- 不改变 ce:brainstorm 或 ce:work
- 保留规划边界（无代码、无命令）
- 引用 deepen-plan 的历史文档不更新 —— 它们是历史记录

## 背景与研究

### 相关代码和模式

- `plugins/compound-engineering/skills/ce-plan/SKILL.md` — 6 个阶段（0-5）。第 5 阶段有子阶段：5.1（审阅）、5.2（写入）、5.3（生成后选项）。新的置信度检查插入到 5.2 和 5.3 之间
- `plugins/compound-engineering/skills/deepen-plan/SKILL.md` — 409 行，7 个阶段（0-6）。阶段 0-5 包含要吸收的逻辑；阶段 6 和生成后增强选项被 ce:plan 自己的生成后流程取代
- `plugins/compound-engineering/skills/lfg/SKILL.md` — 第 3 步有条件地调用 deepen-plan。必须移除
- `plugins/compound-engineering/skills/slfg/SKILL.md` — 第 3 步有条件地调用 deepen-plan。必须移除
- Skill 从文件系统自动发现（plugin.json 中无注册表）。删除目录即移除 skill
- 计划模板 frontmatter 中的 `deepened: YYYY-MM-DD` 字段表示计划已被实质性强化

### 机构经验

- `docs/solutions/skill-design/beta-skills-framework.md` — 工作流链是 `ce:brainstorm` -> `ce:plan` -> `deepen-plan` -> `ce:work`，由 lfg 和 slfg 编排。移除 skill 时，所有调用者必须在同一个 PR 中原子更新
- `docs/solutions/skill-design/beta-promotion-orchestration-contract.md` — 将合并视为编排契约变更。更新每个调用 deepen-plan 的工作流，避免中间状态损坏
- `docs/solutions/plugin-versioning-requirements.md` — 不要手动提升版本。更新 README 数量和表格。运行 `bun run release:validate`

## 关键技术决策

- **新阶段 5.3（置信度检查和深化）：** 插入到当前 5.2（写入计划文件）和当前 5.3（生成后选项，重新编号为 5.4）之间。这是最小的结构变更 —— 只有一个子阶段重新编号。理由：深化作用于已写入的计划，因此必须跟在 5.2 之后，用户应在深化完成或被跳过后才看到生成后选项
- **恢复模式重新深化的快速路径：** 当 ce:plan 检测到现有完整计划且用户请求专门关于深化时，直接短路到阶段 5.3（跳过阶段 1-4）。理由：重新运行完整规划工作流来重新深化将比旧独立 deepen-plan 贵 3-5 倍。快速路径保留了效率
- **管道模式行为：** 深化在管道/disable-model-invocation 模式下使用相同的门控逻辑运行（标准/深度 AND 高风险或置信度缺口）。理由：lfg/slfg 第 3 步已经有等效的条件逻辑；这在内部保留了相同的行为
- **移除 ultrathink 自动深化条款：** ce:plan 第 625 行目前在 ultrathink 时自动运行 deepen-plan。这变得多余，因为现在每次计划运行都会自动评估深化。移除它可防止双重深化
- **临时空间：** 产物支持的研究使用 `.context/compound-engineering/ce-plan/deepen/` 及每次运行子目录。理由：遵循 AGENTS.md 中 ce:plan 的命名空间约定

## 待解决问题

### 规划中已解决

- **置信度检查阶段落在哪里？** 作为阶段 5.3，在写入（5.2）和生成后选项（重新编号 5.4）之间。最小结构变更
- **恢复模式如何区分不完整计划和重新深化请求？** 快速路径：如果计划看起来完整（所有部分存在、单元定义、status: active）且用户请求专门关于深化，则跳到阶段 5.3。否则恢复普通编辑
- **深化在管道模式下运行吗？** 是的，使用相同的门控逻辑。管道模式已经跳过交互式问题；深化不问问题，只报告
- **什么替代 deepen-plan 在生成后选项中的位置？** 没有什么 —— 列表减少一个。如果自动评估通过，计划已充分扎根。不同意的用户可以重新调用 ce:plan 并附带明确的深化指令
- **深化期间智能体结果失败或为空怎么办？** 保留 deepen-plan 阶段 4.2 的回退："如果产物缺失或明显格式错误，重新运行该智能体或回退到直接模式推理"

### 推迟到实施阶段

- 透明状态消息（R2）的确切措辞 —— 在编写实际阶段 5.3 内容时最佳确定
- deepen-plan 引言部分中 `document-review` 和 `deepen-plan` 之间的区别是否应在 ce:plan 中的某处保留 —— 可能作为阶段 5.3 中的简短注释

## 实施单元

- [ ] **单元 1：修改 ce:plan SKILL.md — 添加阶段 5.3、更新阶段 0.1、更新生成后选项、更新模板**

  **目标：** 将 deepen-plan 的置信度缺口评估和有针对性研究吸收到 ce:plan 中作为新阶段 5.3。更新阶段 0.1 以支持重新深化快速路径。将当前阶段 5.3 重新编号为 5.4 并简化。更新计划模板 frontmatter 注释。

  **需求：** R1、R2、R3、R4、R5、R6、R7

  **依赖：** 无

  **文件：**
  - 修改：`plugins/compound-engineering/skills/ce-plan/SKILL.md`

  **方法：**

  *阶段 5.3（置信度检查和深化）：*
  - 在当前 5.2 和 5.3 之间插入新子阶段
  - 从 deepen-plan 移植（不重写）：
    - 阶段 0.2-0.3 门控逻辑（轻量级跳过、风险评估）-> 成为 5.3 顶部的门控
    - 阶段 1 计划结构解析 -> 成为 5.3 内的一步（较轻版本，因为 ce:plan 已经知道自己的结构）
    - 阶段 2 置信度评分（deepen-plan 第 119-200 行的完整清单）-> 整体移植
    - 阶段 3 确定性部分到智能体映射（第 208-248 行）-> 整体移植
    - 阶段 3.2 智能体提示形状 -> 移植
    - 阶段 3.3 执行模式决策（直接 vs 产物支持）-> 移植
    - 阶段 4 研究执行（直接和产物支持模式）-> 移植
    - 阶段 5 合成和重写规则 -> 移植
    - 阶段 6 最终检查 -> 合并到 ce:plan 现有的阶段 5.1 审阅逻辑中
  - 添加透明报告（R2）：在派发智能体之前，报告正在强化哪些部分以及为什么。示例："正在强化 [关键技术决策、系统级影响] —— 决策理由薄弱，跨边界效应未映射"
  - 添加 "confidence check passed" 路径（R4）：当没有缺口超过阈值时，报告并继续到 5.4
  - 添加管道模式注释：深化在管道模式下使用相同的门控逻辑运行，无需用户交互
  - 将临时空间路径更新为 `.context/compound-engineering/ce-plan/deepen/`
  - 从 deepen-plan 阶段 6（第 383-385 行）移植临时清理逻辑：在计划安全写入后，清理临时目录。这尤其重要，因为自动深化意味着用户可能从未意识到产物被创建过

  *阶段 0.1（恢复模式快速路径）：*
  - 添加：当 ce:plan 检测到现有完整计划且用户请求专门关于深化或强化时，直接短路到阶段 5.3
  - "完整计划" 检测：所有主要部分存在、实施单元定义、`status: active`
  - 深化请求检测：用户输入包含信号词如 "deepen"、"strengthen"、"confidence"、"gaps"，或明确说要重新深化计划。普通编辑请求（例如，"更新测试场景"）不应触发快速路径
  - 保留不完整计划的现有恢复行为
  - 如果计划已经有 `deepened: YYYY-MM-DD` 且没有明确的用户重新深化请求，应用相同的置信度缺口评估（R6 —— 不会强制深化）

  *阶段 5.4（生成后选项，原 5.3）：*
  - 移除选项 2（"Run `/deepen-plan`"）及其处理程序
  - 移除 ultrathink 自动深化条款（第 625 行）
  - 重新编号剩余选项（1-6 而非 1-7）

  *计划模板 frontmatter：*
  - 将 `deepened:` 行的注释从 "set later by deepen-plan" 改为 "在置信度检查实质性强化计划时设置"

  **参考模式：**
  - deepen-plan SKILL.md 是所有移植内容的来源事实
  - ce:plan 现有的子阶段结构（阶段 5 内的编号子阶段）
  - ce:plan 现有的管道模式处理（第 589 行）

  **测试场景：**
  - 新的轻量级计划 -> 阶段 5.3 门控并跳过深化，报告 "confidence check passed"
  - 新的标准计划且决策薄弱 -> 阶段 5.3 识别缺口，报告正在强化什么，派发智能体，更新计划
  - 新的标准计划且置信度强 -> 阶段 5.3 评估并报告 "confidence check passed"
  - 管道模式（lfg/slfg）-> 深化使用相同的门控逻辑自动运行，无交互式问题
  - 恢复模式且明确深化请求 -> 快速路径到阶段 5.3
  - 恢复模式且无深化请求 -> 普通计划编辑流程

  **验证：**
  - 阶段 5.3 包含来自 deepen-plan 的完整置信度评分清单
  - 阶段 5.3 包含来自 deepen-plan 的完整部分到智能体映射
  - 阶段 0.1 具有重新深化快速路径
  - ce:plan SKILL.md 中无 `/deepen-plan` 的剩余引用
  - ultrathink 条款已移除
  - 计划模板 frontmatter 注释已更新

---

- [ ] **单元 2：删除 deepen-plan skill 目录**

  **目标：** 从插件中移除 deepen-plan skill

  **需求：** R6

  **依赖：** 单元 1（ce:plan 必须在删除之前吸收逻辑）

  **文件：**
  - 删除：`plugins/compound-engineering/skills/deepen-plan/SKILL.md`（整个 `deepen-plan/` 目录）

  **方法：**
  - 删除目录 `plugins/compound-engineering/skills/deepen-plan/`
  - Skill 从文件系统自动发现，因此无需注册表更新

  **验证：**
  - `plugins/compound-engineering/skills/deepen-plan/` 不再存在
  - 列出 skill 时不出现 `deepen-plan` skill

---

- [ ] **单元 3：更新 lfg 和 slfg 编排器**

  **目标：** 由于 ce:plan 现在内部处理深化，从两个编排 skill 中移除 deepen-plan 步骤

  **需求：** R1、R6

  **依赖：** 单元 1

  **文件：**
  - 修改：`plugins/compound-engineering/skills/lfg/SKILL.md`
  - 修改：`plugins/compound-engineering/skills/slfg/SKILL.md`

  **方法：**

  *lfg：*
  - 移除第 3 步（第 16-20 行：有条件的 deepen-plan 调用及其 GATE）
  - 将步骤 4-9 重新编号为 3-8
  - 更新开场指令以移除对第 3 步计划验证的引用
  - 保持第 2 步（`/ce:plan`）及其 GATE 不变 —— ce:plan 现在内部处理深化

  *slfg：*
  - 移除第 3 步（第 14-17 行：有条件的 deepen-plan 调用）
  - 将第 4 步重新编号为 3（`/ce:work`）
  - 将步骤 5-10 重新编号为 4-9
  - 保持第 2 步（`/ce:plan`）不变

  **参考模式：**
  - lfg 现有的带 GATE 标记的步骤结构
  - slfg 现有的阶段结构（顺序、并行、自动修复、最终化）

  **验证：**
  - lfg 或 slfg 中无 `deepen-plan` 或 `deepen` 的引用
  - 步骤编号连续无间隙
  - lfg 流程为：可选 ralph-loop -> ce:plan（带 GATE）-> ce:work（带 GATE）-> ce:review mode:autofix -> todo-resolve -> test-browser -> feature-video -> DONE。保留 ce:work 后的现有 GATE
  - slfg 流程为：可选 ralph-loop -> ce:plan -> ce:work（swarm）-> 并行 ce:review mode:report-only + test-browser -> ce:review mode:autofix -> todo-resolve -> feature-video -> DONE

---

- [ ] **单元 4：更新外围引用**

  **目标：** 从 README、AGENTS.md、learnings-researcher 和 document-review 中移除过时的 deepen-plan 引用

  **需求：** R6、R7

  **依赖：** 单元 2

  **文件：**
  - 修改：`plugins/compound-engineering/README.md`
  - 修改：`plugins/compound-engineering/AGENTS.md`
  - 修改：`plugins/compound-engineering/agents/research/learnings-researcher.md`
  - 修改：`plugins/compound-engineering/skills/document-review/SKILL.md`

  **方法：**

  *README.md：*
  - 从核心工作流表中移除 `/deepen-plan` 行
  - 更新 `/ce:plan` 描述以提及它包含自动置信度检查
  - 核实组件表中的 skill 数量是否仍显示 "40+"（移除 1 个 skill，添加 0 个）

  *AGENTS.md：*
  - 第 116 行：将 `/deepen-plan` 示例替换为另一个有效 skill（例如 `/ce:compound` 或 `/changelog`）

  *learnings-researcher.md：*
  - 移除 `/deepen-plan` 集成点行。深化行为现在在 ce:plan 内部，而 ce:plan 已经在阶段 1.1 中调用 learnings-researcher。阶段 5.3 的智能体映射也包括用于 "Context & Research" 缺口的 learnings-researcher，因此集成得以保留

  *document-review SKILL.md：*
  - 第 196 行：更新 "do not modify" 调用者列表 —— 移除 `deepen-plan-beta` 和 `ce-plan-beta`（两者都是过时的 beta 名称）。更新为当前准确的调用者：`ce-brainstorm`、`ce-plan`

  **验证：**
  - 这些文件中无 `deepen-plan` 或 `/deepen-plan` 的引用
  - README 核心工作流表少一行
  - `bun run release:validate` 通过

---

- [ ] **单元 5：更新转换器和写入器测试**

  **目标：** 将测试数据中的 deepen-plan 引用替换为另一个 skill 名称，以便测试仍然验证斜杠命令重映射行为

  **需求：** R6

  **依赖：** 单元 2

  **文件：**
  - 修改：`tests/codex-writer.test.ts`
  - 修改：`tests/codex-converter.test.ts`
  - 修改：`tests/droid-converter.test.ts`
  - 修改：`tests/copilot-converter.test.ts`
  - 修改：`tests/pi-converter.test.ts`
  - 修改：`tests/review-skill-contract.test.ts`

  **方法：**
  - 在每个测试文件中，将测试输入数据和预期输出中的 `deepen-plan` 替换为另一个具有相同结构属性的现有 skill 名称（非 `ce:` 前缀、带连字符的名称）。好的候选：`reproduce-bug`、`git-commit` 或 `todo-resolve`
  - `review-skill-contract.test.ts` 第 157 行：将测试描述从 "deepen-plan reviewer" 更新为匹配替换的 skill 名称（或更新以反映测试实际验证的内容 —— 它测试 `data-migration-expert` 智能体内容）
  - 无需转换器源代码更改 —— 仓库研究确认 `src/` 中没有硬编码的 deepen-plan 引用

  **参考模式：**
  - 每个文件中现有的测试数据结构
  - 为清晰起见，在所有测试文件中使用一致的替换 skill 名称

  **测试场景：**
  - 所有现有测试断言使用替换 skill 名称通过
  - 每个目标（Codex、Droid、Copilot、Pi）的斜杠命令重映射行为仍然得到验证

  **验证：**
  - `bun test` 通过
  - 测试文件中无 `deepen-plan` 的引用

---

- [ ] **单元 6：验证插件一致性**

  **目标：** 确保 skill 移除不会破坏插件元数据或市场一致性

  **需求：** R6

  **依赖：** 单元 1-5

  **文件：**
  - 读取（仅验证）：`plugins/compound-engineering/.claude-plugin/plugin.json`
  - 读取（仅验证）：`.claude-plugin/marketplace.json`

  **方法：**
  - 运行 `bun run release:validate` 检查一致性
  - 运行 `bun test` 确认所有测试通过
  - 验证活跃 skill 文件中无剩余的 `deepen-plan` 引用（历史文档除外）

  **验证：**
  - `bun run release:validate` 通过
  - `bun test` 通过
  - `grep -r "deepen-plan" plugins/compound-engineering/skills/` 无结果
  - `grep -r "deepen-plan" plugins/compound-engineering/agents/` 无结果
  - `grep -r "deepen-plan" plugins/compound-engineering/README.md` 无结果
  - 注意：CHANGELOG.md 和 `docs/plans/`、`docs/brainstorms/`、`docs/solutions/` 中的历史文档仍将包含 deepen-plan 引用 —— 这些是历史记录，不应更新

## 系统级影响

- **交互图：** ce:plan 的阶段 5.3 派发与 deepen-plan 使用的相同研究和审阅智能体。智能体契约不变 —— 只有调用者改变。lfg 和 slfg 失去一步，但一无所获，因为 ce:plan 内部处理深化
- **错误传播：** 如果阶段 5.3 期间智能体派发失败，保留 deepen-plan 阶段 4.2 的回退：重新运行智能体或回退到直接模式推理。即使深化部分失败，计划仍写入磁盘
- **状态生命周期风险：** `deepened:` frontmatter 字段继续仅在做出实质性更改时设置。由旧独立 deepen-plan 深化的计划保留其 `deepened:` 日期 —— 无需迁移
- **API 表面对等性：** 转换器测试使用 deepen-plan 作为斜杠命令重映射的样本数据。更新为不同的 skill 名称后，所有目标转换器（Codex、Droid、Copilot、Pi）继续验证相同的重映射行为
- **集成覆盖：** 所有调用者（lfg、slfg、ce:plan、README、AGENTS.md、learnings-researcher、document-review）在一个 PR 中的原子更新防止了中间状态损坏（依据 beta-promotion-orchestration-contract.md 的经验）

## 风险与依赖

- **风险：阶段 5.3 内容大小。** 将约 300 行 deepen-plan 逻辑吸收到 ce:plan 中使其显著变长（~950+ 行）。缓解：内容自包含在一个子阶段中，如果 token 压力成为问题，可以提取到引用文件中
- **风险：转换器测试脆弱性。** 更改测试输入数据可能揭示转换器逻辑中的隐式假设。缓解：仓库研究确认 `src/` 中没有硬编码的 deepen-plan 引用。测试仅将其用作通用样本数据
- **风险：孤立的临时目录。** 之前运行的现有 `.context/compound-engineering/deepen-plan/` 目录不会被清理。缓解：这些是短暂的临时文件，没有功能影响；不值得特殊处理

## 来源与参考

- **来源文档：** [docs/brainstorms/2026-03-26-merge-deepen-into-plan-requirements.md](docs/brainstorms/2026-03-26-merge-deepen-into-plan-requirements.md)
- Deepen-plan 来源：`plugins/compound-engineering/skills/deepen-plan/SKILL.md`
- Ce:plan 来源：`plugins/compound-engineering/skills/ce-plan/SKILL.md`
- 经验：`docs/solutions/skill-design/beta-skills-framework.md`、`docs/solutions/skill-design/beta-promotion-orchestration-contract.md`、`docs/solutions/plugin-versioning-requirements.md`
