---
title: "feat: 使 ce:review-beta 自主化并兼容流水线"
type: feat
status: active
date: 2026-03-23
origin: direct user request and planning discussion on ce:review-beta standalone vs. autonomous pipeline behavior
---

# 使 ce:review-beta 自主化并兼容流水线

## 概述

将 `ce:review-beta` 从纯交互式独立审查工作流重新设计为一个策略驱动的审查引擎，支持三种显式模式：`interactive`、`autonomous` 和 `report-only`。重新设计应在保留当前独立手动审查 UX 的同时，支持在自动化工作流中进行免手审查和安全自动修复，并为不应自动修复的内容定义干净的剩余工作交接。本计划仅针对 beta；在 beta 行为验证后，提升到稳定的 `ce:review` 以及任何 `lfg` / `slfg` 切换都应仅在后续计划中进行。

## 问题框架

`ce:review-beta` 目前在一个循环中混合了三种职责：

1. 审查与综合
2. 人类对修复内容的批准
3. 本地修复、重新审查和推送/PR 后续步骤

这对于独立使用是可以接受的，但对于自主编排来说是错误的形状：

- `lfg` 目前将审查视为下游解析和浏览器测试之前的上游生产者
- `slfg` 目前并行运行审查和浏览器测试，这仅在审查是非变异的情况下才是安全的
- `resolve-todo-parallel` 期望一个持久的剩余工作合约（`todos/`），而 `ce:review-beta` 目前试图内联解决已接受的发现
- 发现模式缺乏路由元数据，因此严重度承担了太多工作；紧急性和自动修复资格是不同的问题

结果是该工作流难以安全提升：它可以交互式，或自主式，或拥有变异，但如果没有显式模式模型和更清晰的所有权边界，就不能同时是这三种。

## 需求追溯

- R1. `ce:review-beta` 支持显式执行模式：`interactive`（默认）、`autonomous` 和 `report-only`
- R2. `autonomous` 模式从不向用户提问，从不等待批准，仅应用策略允许的安全修复
- R3. `report-only` 模式严格只读，可以安全地与其他只读验证步骤并行运行
- R4. 发现通过显式的可修复性元数据路由，而不仅仅通过严重度
- R5. `ce:review-beta` 可以对 `safe_auto` 发现运行一次有界的 skill 内自动修复遍历，然后对变更范围重新审查
- R6. 剩余的可操作发现作为持久的下游工作产物发出；顾问输出保持仅报告
- R7. CE 辅助输出（`learnings`、`agent-native`、`schema-drift`、`deployment-verification`）被保留，但只有部分成为可操作工作项
- R8. beta 合约使未来的编排约束显式化，以便后续的 `lfg` / `slfg` 切换不会在同一个 checkout 上并发运行变异审查和浏览器测试
- R9. 围绕交互模式、路由和编排边界的重复回归类别获得轻量级合约覆盖

## 范围边界

- 保留现有的人物组合、置信度门槛和综合模型作为基础架构
- 不重新设计每个审查者角色的提示词，超出它们需要发出的元数据
- 不引入新的通用编排框架；尽可能复用现有 skill 模式
- 不自动修复部署检查清单、残余风险或其他仅顾问输出
- 除非审查 skill 的 frontmatter 或引用需要，否则不尝试广泛的转换器/平台工作
- Beta 仍然是本计划中唯一的实现目标；稳定提升被故意推迟到验证后的后续计划

## 背景与研究

### 相关代码和模式

- `plugins/compound-engineering/skills/ce-review-beta/SKILL.md`
  - 当前的阶段性审查流水线，包含交互式严重度接受、内联修复器、重新审查提议和修复后推送/PR 操作
- `plugins/compound-engineering/skills/ce-review-beta/references/findings-schema.json`
  - 当前结构化的人物发现合约；目前缺少用于自主处理的路由元数据
- `plugins/compound-engineering/skills/ce-review/SKILL.md`
  - 当前稳定审查工作流；创建持久的 `todos/` 产物而不是内联修复发现
- `plugins/compound-engineering/skills/resolve-todo-parallel/SKILL.md`
  - 现有的剩余工作解析器；在工作已经外部化后并行处理项目
- `plugins/compound-engineering/skills/file-todos/SKILL.md`
  - 现有的审查 -> 分类 -> todo -> 解析集成合约
- `plugins/compound-engineering/skills/lfg/SKILL.md`
  - 顺序编排器，其未来的切换约束应告知 beta 合约，即使本计划不修改它
- `plugins/compound-engineering/skills/slfg/SKILL.md`
  - 群体编排器，其当前的审查/浏览器并行性定义了一个重要的未来集成约束，即使本计划不修改它
- `plugins/compound-engineering/skills/ce-compound-refresh/SKILL.md`
  - 仓库中显式 `mode:autonomous` 参数处理和保守非交互行为的强先例
- `plugins/compound-engineering/skills/ce-plan/SKILL.md`
  - 流水线模式跳过交互式问题的强先例

### 制度性经验

- `docs/solutions/skill-design/compound-refresh-skill-improvements.md`
  - 显式自主模式优于基于工具的自动检测
  - 自主模式中的模糊情况应保守记录，而不是猜测
  - 报告结构应区分已应用的操作和推荐的后续步骤
- `docs/solutions/skill-design/beta-skills-framework.md`
  - Beta skill 应保持隔离直到验证
  - 提升是重新连接 `lfg` / `slfg` 的正确时机，这在本计划范围之外

### 外部研究决策

跳过。这是一个仓库内部的编排和 skill 设计变更，具有强大的现有本地模式用于自主模式、beta 提升和剩余工作处理。

## 关键技术决策

- **使用显式模式参数而不是自动检测。** 遵循 `ce:compound-refresh`，要求 `mode:autonomous` / `mode:report-only` 参数。交互式保持默认。这避免了将 "没有问题工具" 与 "无头工作流" 混为一谈。
- **语义上分离审查与变异，而不是创建两个独立的 skill。** `ce:review-beta` 应始终执行相同的审查和综合阶段。变异行为成为叠加其上的模式控制阶段。
- **按可修复性路由，而不是按严重度。** 添加显式的每发现路由字段，如 `autofix_class`、`owner` 和 `requires_verification`。严重度仍然是紧急性；它不再暗示谁采取行动。
- **保留一个 skill 内修复器，但仅用于 `safe_auto` 发现。** 当前的 "只有一个修复子智能体" 规则对于一致树编辑仍然是正确的。变化在于修复器由策略和路由元数据选择，而不是由交互式严重度提示选择。
- **同时发出临时和持久输出。** 使用 `.context/compound-engineering/ce-review-beta/<run-id>/` 存放每次运行的机器可读报告，并仅为属于下游的未解决可操作发现创建持久的 `todos/` 项目。
- **按产物类别处理 CE 辅助输出。**
  - `learnings-researcher`：上下文/顾问，除非有具体发现证实它
  - `agent-native-reviewer`：通常是 `gated_auto` 或 `manual`，偶尔当修复纯粹是本地和机械性时为 `safe_auto`
  - `schema-drift-detector`：默认 `manual` 或 `gated_auto`；默认不盲目自动修复
  - `deployment-verification-agent`：始终是顾问/操作性的，从不自动修复
- **设计 beta 合约，使未来的编排切换是安全的。** beta 必须显式说明变异审查不能在同一个 checkout 上与浏览器测试并发运行。该要求是验证和未来切换标准的一部分，而不是同一计划中重写 `slfg`。
- **将推送/PR 创建决策移出自主审查。** 交互式独立模式仍可提供下一步提示。自主和仅报告模式应在产生修复和/或剩余产物后停止；任何未来的父工作流决定提交、推送和 PR 时间。
- **添加轻量级合约测试。** 重复的回归来自指令边界漂移。字符串和结构级别的合约测试是合理的，即使行为是由提示词驱动的。

## 开放问题

### 规划中已解决

- **ce:review-beta 应保留任何嵌入式修复循环吗？** 是的，但仅在显式模式/策略下用于 `safe_auto` 发现。剩余工作被交接出去。
- **自主模式应从缺乏交互性推断吗？** 不。使用显式的 `mode:autonomous`。
- **slfg 应保持审查和浏览器测试并行吗？** 不，一旦审查可以变异 checkout。在稳定树上运行浏览器测试，位于变异审查阶段之后。
- **剩余工作应是 `todos/`、`.context/` 还是两者？** 两者。`.context` 保存运行产物；`todos/` 仅用于持久的未解决可操作工作。

### 推迟到实现

- `findings-schema.json` 中确切的元数据字段名称
- `report-only` 是否应暗示与 `interactive` / `autonomous` 不同的默认输出模板部分排序
- 剩余 `todos/` 应由 `ce:review-beta` 直接创建，还是通过审查和解析流程共享的小助手/引用模板创建

## 高层技术设计

这说明了预期方法，是审查的方向性指导，而不是实现规范。实现智能体应将其视为上下文，而不是要复现的代码。

```text
审查阶段 -> 综合 -> 按 autofix_class/owner 分类输出
               -> 如果 mode=report-only：发出报告 + 停止
               -> 如果 mode=interactive：从用户获取策略
               -> 如果 mode=autonomous：使用参数/默认策略
               -> 在 safe_auto 集合上运行单一修复器
               -> 验证测试 + 聚焦重新审查
               -> 为未解决的可操作项目发出剩余 todos
               -> 为不可操作的输出发出顾问/报告部分
```

## 实现单元

- [x] **单元 1：向 ce:review-beta 添加显式模式处理和路由元数据**

**目标：** 为 `ce:review-beta` 提供独立、自主和只读流水线使用的清晰执行合约。

**需求：** R1、R2、R3、R4、R7

**依赖：** 无

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-review-beta/SKILL.md`
- 修改：`plugins/compound-engineering/skills/ce-review-beta/references/findings-schema.json`
- 修改：`plugins/compound-engineering/skills/ce-review-beta/references/review-output-template.md`
- 修改：`plugins/compound-engineering/skills/ce-review-beta/references/subagent-template.md`（如果路由元数据需要在生成提示词中明确说明）

**方法：**
- 在 `SKILL.md` 顶部附近添加模式检测部分，使用 `ce:compound-refresh` 中已建立的 `mode:autonomous` 参数模式
- 引入 `mode:report-only` 与 `mode:autonomous` 并列
- 将所有交互式问题指令限定为仅适用于交互模式
- 扩展 `findings-schema.json`，添加面向路由的字段，如：
  - `autofix_class`：`safe_auto | gated_auto | manual | advisory`
  - `owner`：`review-fixer | downstream-resolver | human | release`
  - `requires_verification`：boolean
- 更新审查输出模板，使最终报告能够区分：
  - 已应用的修复
  - 剩余的可操作工作
  - 顾问/操作性说明

**遵循的模式：**
- `plugins/compound-engineering/skills/ce-compound-refresh/SKILL.md` 显式自主模式结构
- `plugins/compound-engineering/skills/ce-plan/SKILL.md` 流水线模式问题跳过

**测试场景：**
- 交互模式仍然呈现问题和下一步提示
- `mode:autonomous` 从不提问，从不等待用户输入
- `mode:report-only` 不执行编辑，不执行提交/推送/PR 操作
- 辅助智能体输出可以在最终报告中保留，而不被视为可自动修复的工作

**验证：**
- `tests/review-skill-contract.test.ts` 断言三种模式标记和交互式范围规则
- `bun run release:validate` 通过

- [x] **单元 2：围绕策略驱动的安全自动修复和有界重新审查重新设计修复循环**

**目标：** 用适用于交互式和自主上下文的修复循环替换当前以严重度提示为中心的修复循环。

**需求：** R2、R4、R5、R7

**依赖：** 单元 1

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-review-beta/SKILL.md`
- 添加：`plugins/compound-engineering/skills/ce-review-beta/references/fix-policy.md`（如果分类和策略表对 `SKILL.md` 来说太大）
- 修改：`plugins/compound-engineering/skills/ce-review-beta/references/review-output-template.md`

**方法：**
- 用分类阶段替换 "Severity Acceptance" 作为主要决策点，该阶段按 `autofix_class` 分组综合发现
- 在交互模式中，仅向用户询问分类后仍然模糊的策略决策
- 在自主模式中，使用保守默认值：
  - 应用 `safe_auto`
  - 保留 `gated_auto`、`manual` 和 `advisory` 未解决
- 保留 "只有一个修复子智能体" 规则以保持一致性
- 用 `max_rounds`（例如 2）限定循环，并要求在任何应用的修复集之后进行目标验证和聚焦重新审查
- 将提交/推送/PR 创建步骤限制为仅交互模式；自主和仅报告模式在发出输出后停止

**遵循的模式：**
- `docs/solutions/skill-design/compound-refresh-skill-improvements.md` 已应用 vs 推荐区分
- 现有的 `ce-review-beta` 单一修复器规则

**测试场景：**
- 在自主模式中，`safe_auto` 测试发现无需用户输入即可修复并重新审查
- `gated_auto` API 合约或 authz 发现作为剩余可操作工作保留，不自动修复
- 部署检查清单保持顾问性质，从不进入修复器队列
- 零发现完全跳过修复阶段
- 重新审查是有界的，不会无限递归

**验证：**
- `tests/review-skill-contract.test.ts` 断言自主模式在修复路径中没有强制性的用户问题步骤
- 手动干运行：从头到尾阅读修复循环散文，验证策略门之外没有变异拥有步骤

- [x] **单元 3：定义剩余产物和下游交接行为**

**目标：** 使自主审查与下游工作流兼容，而不是与它们竞争。

**需求：** R5、R6、R7

**依赖：** 单元 2

**文件：**
- 修改：`plugins/compound-engineering/skills/ce-review-beta/SKILL.md`
- 修改：`plugins/compound-engineering/skills/resolve-todo-parallel/SKILL.md`
- 修改：`plugins/compound-engineering/skills/file-todos/SKILL.md`
- 添加：`plugins/compound-engineering/skills/ce-review-beta/references/residual-work-template.md`（如果专用的持久工作形状有助于保持审查散文更简洁）

**方法：**
- 在 `.context/compound-engineering/ce-review-beta/<run-id>/` 下编写每次运行审查产物，包含：
  - 综合发现
  - 已自动修复的内容
  - 剩余未解决的内容
  - 仅顾问输出
- 仅为 `owner` 是下游解析的未解决可操作发现创建持久的 `todos/` 项目
- 更新 `resolve-todo-parallel` 以显式承认此来源，以便剩余审查工作可以在不假装一切都来自稳定 `ce:review` 的情况下被接收
- 更新 `file-todos` 集成指导以反映新流程：
  - review-beta autonomous -> residual todos -> resolve-todo-parallel
  - 仅顾问输出不会变成 todos

**遵循的模式：**
- `AGENTS.md` 中的 `.context/compound-engineering/<workflow>/<run-id>/` 临时空间约定
- 现有的 `file-todos` 审查/解析生命周期

**测试场景：**
- 只有顾问输出的自主审查不创建 todos
- 有 2 个未解决可操作发现的自主审查恰好创建 2 个剩余 todos
- 剩余工作项排除受保护产物清理建议
- 运行产物足以解释 skill 内修复器变更了什么 vs 还留下什么

**验证：**
- `tests/review-skill-contract.test.ts` 断言文档化的 `.context` 和 `todos/` 交接规则
- 任何 skill 清单/引用变更后 `bun run release:validate` 通过

- [x] **单元 4：为模式、交接和未来集成边界添加以合约为重点的回归覆盖**

**目标：** 捕获反复逃脱手动审查的特定指令边界回归。

**需求：** R8、R9

**依赖：** 单元 1-3

**文件：**
- 添加：`tests/review-skill-contract.test.ts`
- 可选修改：`package.json`，仅当需要新的测试入口点时（优先使用现有的 Bun 测试设置，不更改包）

**方法：**
- 添加一个聚焦测试，读取相关 skill 文件并断言合约级不变量，而不是脆弱的全文件快照
- 覆盖：
  - `ce-review-beta` 模式标记和模式特定行为短语
  - 自主/仅报告路径中不存在无条件的交互式提示
  - 显式剩余工作交接语言
  - 显式文档说明变异审查不能在同一个 checkout 上与浏览器测试并发运行
- 保持断言语义化和局部化；避免对大型 markdown 文件进行快照

**遵循的模式：**
- 现有的直接读取仓库文件进行发布/配置验证的 Bun 测试

**测试场景：**
- 缺少 `mode:autonomous` 块失败
- 在自主路径中重新引入无条件的 "Ask the user" 文本失败
- 缺少剩余 todo 交接文本失败
- 缺少关于变异审查 vs 浏览器测试的未来集成约束失败

**验证：**
- `bun test tests/review-skill-contract.test.ts`
- 完整 `bun test`

## 风险与依赖

- **过于激进的自动修复分类。**
  - 缓解：保守默认值、`gated_auto` 桶、有界遍历、聚焦重新审查
- **`ce:review-beta` 和 `resolve-todo-parallel` 之间的双重所有权混淆。**
  - 缓解：显式的 owner/routing 元数据和持久的剩余工作合约
- **脆弱的合约测试。**
  - 缓解：仅断言边界不变量，而不是完整的 markdown 快照
- **提升变动。**
  - 缓解：保持 beta 隔离，直到单元 4 合约覆盖和手动验证通过

## 来源与参考

- 相关 skill：
  - `plugins/compound-engineering/skills/ce-review-beta/SKILL.md`
  - `plugins/compound-engineering/skills/ce-review/SKILL.md`
  - `plugins/compound-engineering/skills/resolve-todo-parallel/SKILL.md`
  - `plugins/compound-engineering/skills/file-todos/SKILL.md`
  - `plugins/compound-engineering/skills/lfg/SKILL.md`
  - `plugins/compound-engineering/skills/slfg/SKILL.md`
- 制度性学习：
  - `docs/solutions/skill-design/compound-refresh-skill-improvements.md`
  - `docs/solutions/skill-design/beta-skills-framework.md`
- 支持模式参考：
  - `plugins/compound-engineering/skills/ce-compound-refresh/SKILL.md`
  - `plugins/compound-engineering/skills/ce-plan/SKILL.md`
