---
title: "基于状态门控的待办事项解决：让 pending/ready 区分具备实际约束力"
category: workflow
date: "2026-03-24"
tags:
  - todo-system
  - status-lifecycle
  - review-pipeline
  - triage
  - safety-gate
related_components:
  - plugins/compound-engineering/skills/todo-resolve/
  - plugins/compound-engineering/skills/ce-review/
  - plugins/compound-engineering/skills/todo-triage/
  - plugins/compound-engineering/skills/todo-create/
problem_type: correctness-gap
---

# 基于状态门控的待办事项解决

## 问题

待办系统在一个三个 skill（`todo-create`、`todo-triage`、`todo-resolve`）中定义了三态生命周期（`pending` -> `ready` -> `complete`）。不同的来源创建待办事项时带有不同的状态假设：

| 来源 | 创建时的状态 |  reasoning |
|--------|---------------|-----------|
| `ce:review`（自动修复模式） | `ready` | 内置分流：置信度门控（>0.60）、跨 8 个角色的合并/去重、负责人路由。仅为 `downstream-resolver` 发现创建待办事项 |
| `todo-create`（手动） | `pending`（默认） | 模板默认值 |
| `test-browser`、`test-xcode` | 通过 `todo-create` | 继承默认值 |

`todo-resolve` 会解决所有待办事项，无论状态如何。这意味着未经分流的、可能模棱两可的发现可以在无人审核的情况下自动实现。`pending`/`ready` 的区分纯粹是装饰性的——没有任何东西依赖它的死元数据。

## 根本原因

状态字段虽然在 schema 中定义，但在解决边界上从未被强制执行。`todo-resolve` 加载每一个未完成的待办事项并尝试修复它，将原本预期的 `pending -> triage -> ready -> resolve` 流程压缩成了扁平的"全部解决"方式。

## 解决方案

更新 `todo-resolve`，在其 Analyze 步骤中按状态对待办事项进行分区：

- **`ready`**（状态字段或文件名中包含 `-ready-`）：解决这些
- **`pending`**：完全跳过，在结束时报告并提示运行 `/todo-triage`
- **`complete`**：忽略

这是一个仅作用于 `todo-resolve/SKILL.md` 的单文件变更。没有 schema 变更、没有新字段、没有修改 `todo-create` 或 `todo-triage`——只是在解决边界强制执行现有约定。

## 关键洞察：没有自动化来源会创建 `pending` 待办事项

没有自动化来源会创建 `pending` 待办事项。`pending` 状态专门用于人工编写、需要在执行前进行分流的待办工作项。

安全模型变为：
- **`ready`** = 可自动修复。分流已经在上游发生（要么内置于审核流程，要么通过显式的 `/todo-triage`）。
- **`pending`** = 需要人工判断。要么是手动创建的，要么来自旧版审核路径。

这使得自动解决在设计上就是安全的：质量门控在上游（审核中），而不是在解决边界。

## 预防策略

### 让状态转换具备实际约束力，而非仅作建议

如果存在状态字段，至少必须有一个下游消费者根据它进行分支。如果没有任何东西依赖该值，这个字段就是死元数据。

- **在消费边界根据状态进行门控。** 任何读取待办事项的 skill 必须在处理前按状态分区。
- **要求显式的跳过并报告。** 静默跳过与静默接受无法区分。当 skill 按状态过滤时，它必须报告过滤掉了什么。
- **对新状态默认拒绝。** 如果添加了新的状态值，现有消费者应该跳过未知状态，而不是处理所有内容。

### 死元数据检测

在审核定义了状态字段的 skill 时，问自己："如果这个字段永远是同一个值，会有什么变化？"如果答案是"没有"，那这个字段就是死元数据，需要强制执行或移除。这正是导致原始问题的场景。

### 生产者声明消费者预期

当 skill 创建供下游消费的产物时，它应该说明下游哪个 skill 会处理它们，以及该 skill 需要什么状态前置条件。反过来也应成立：消费 skill 应该说明哪些上游流程会以预期状态产生条目。

## 交叉引用

- [beta-promotion-orchestration-contract.md](../skill-design/beta-promotion-orchestration-contract.md) — 推广风险：如果模式标志在推广过程中被丢弃，上游会产生错误的产物
- [compound-refresh-skill-improvements.md](../skill-design/compound-refresh-skill-improvements.md) — "自主模式下的保守置信度"原则，推动了状态强制执行
- [claude-permissions-optimizer-classification-fix.md](../skill-design/claude-permissions-optimizer-classification-fix.md) — "流水线顺序是架构不变量"模式；同样的概念适用于 review -> triage -> resolve 流程
