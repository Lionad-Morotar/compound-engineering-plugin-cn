---
date: 2026-03-26
topic: merge-deepen-into-plan
---

# 将 Deepen-Plan 合并进 ce:plan

## 问题框架

ce:plan 和 deepen-plan 两个 skill 构成一个顺序工作流，用户被提供了一个选择（"是否要深化？"），但他们并不见得比智能体更能评估这个选择的价值。当 deepen-plan 运行时，它已经自行评估了深化的必要性并据此设置了门槛。用户的决策增加了摩擦，却没有增加价值。

以当前大语言模型的能力来看，当初对过度规划的担忧已不再是一个实质性的风险——深化 skill 本身已经通过范围评估和置信度打分进行了自我限制。

## 需求

- R1. ce:plan 在初始计划生成后，自动评估并深化自己的输出，无需请求用户批准。
- R2. 当深化执行时，ce:plan 报告它正在强化哪些部分以及原因（保持透明，但不需要用户做决策）。
- R3. 对于 Lightweight 计划，除非检测到高风险主题，否则跳过深化（保留 deepen-plan 现有的门槛逻辑）。
- R4. 对于 Standard 和 Deep 计划，ce:plan 使用 deepen-plan 的 checklist-first、风险加权评分方法来评估置信度缺口。如果没有缺口超过阈值，则报告"置信度检查通过"并继续。
- R5. 当发现缺口时，ce:plan 派遣针对性的研究智能体（deepen-plan 的确定性智能体映射）仅强化薄弱部分。
- R6. deepen-plan skill 作为独立命令被移除。对已有计划进行重新深化，通过以 resume 模式重新运行 ce:plan 来处理。在 resume 模式下，ce:plan 应用与全新计划相同的置信度缺口评估——仅在缺口需要时才深化，除非用户明确要求深化。
- R7. ce:plan 中"运行 deepen-plan"的生成后选项被移除。生成后选项变得更简单。

## 成功标准

- ce:plan 生成的计划至少与旧的 ce:plan + 手动 deepen-plan 流程一样强
- 用户无需决定是否深化——由智能体处理
- 用户能看到正在强化的内容（非黑盒）
- 少一个需要了解的 skill，工作流更简单
- 任何范围层级（Lightweight、Standard、Deep）的计划质量均无回退

## 范围边界

- 这不改变深化的具体内容——只改变它所处的位置和由谁来决定运行它
- 不改变深化逻辑本身（置信度评分、智能体选择、章节重写）
- 不改变 ce:brainstorm 或 ce:work
- 规划边界（不写代码、不执行命令）保持不变
- deepen-plan 的临时工作空间（`.context/compound-engineering/deepen-plan/`）迁移到 ce:plan 的命名空间下

## 关键决策

- **智能体决策，用户知情**：智能体评估深化是否增加价值并自动执行。用户会看到一条简短的状态消息，说明正在强化的内容，但不需要批准。原因：用户并不比智能体更擅长评估这一点，而且现有的门槛逻辑已经能防止无意义的深化。
- **无独立的 deepen 命令**：对已有计划重新深化通过 ce:plan 的 resume 模式处理。原因：心智模型更简单，所有规划工作只有一个入口。
- **吸收，而非调用**：深化逻辑作为新阶段被整合进 ce:plan，而不是 ce:plan 将 deepen-plan 作为子 skill 调用。原因：消除 skill 边界，简化维护。

## 待解决问题

### 推迟到规划阶段

- [影响 R1][技术] ce:plan 的阶段结构中，置信度检查和深化阶段应放在何处——作为当前生成后选项之前的新 Phase 5，还是整合进 Phase 4（计划撰写）？
- [影响 R6][技术] ce:plan 的 resume 模式应如何区分"恢复未完成的计划"和"重新深化已完成的计划"？可能基于 frontmatter（`deepened: YYYY-MM-DD` 是否存在）。
- [影响 R5][技术] deepen-plan 的基于 artifact 的研究模式（用于更大范围）应使用 `.context/compound-engineering/ce-plan/deepen/` 还是按运行划分的子目录？

## 下一步

-> /ce:plan 进行结构化实现规划
