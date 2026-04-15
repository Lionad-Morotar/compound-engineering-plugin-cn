---
title: 研究智能体的分派在整个 skill 管道中有意地被分离
date: 2026-04-05
category: skill-design
module: compound-engineering
problem_type: best_practice
component: tooling
severity: low
applies_when:
  - 评估 ce:plan 中对 repo-research-analyst 或 learnings-researcher 的调用是否重复了 ce:brainstorm 或 ce:work 的工作
  - 添加新的研究智能体并决定管道哪个阶段应分派它
  - 考虑类似 Slack researcher 模式的透传优化（commit f7a14b76）
tags:
  - research-agent
  - pipeline
  - skill-design
  - deduplication
  - ce-plan
  - ce-brainstorm
  - ce-work
---

# 研究智能体的分派在整个 skill 管道中有意地被分离

## 背景

在将 Slack researcher 智能体优化为避免 ce:brainstorm 和 ce:plan 之间的冗余工作后（`tmchow/slack-analyst-agent` 上的 commit f7a14b76），一个自然的问题出现了：`repo-research-analyst` 和 `learnings-researcher` 是否存在同样的重复问题？两者都在每次运行的 ce:plan 第 1.1 阶段被分派，无论 ce:brainstorm 是否产出了 origin 文档。

调查确认不存在重复。三个工作流阶段处理的是刻意分离的信息类型，研究智能体分派 cleanly 遵循这一分离。

## 指导原则

brainstorm -> plan -> work 管道按信息类型分离研究：

**ce:brainstorm** 收集*产品上下文*（要构建什么）。它执行一个内联的"现有上下文扫描"——专注于产品问题的表层文件发现。它**不会**分派 `repo-research-analyst` 或 `learnings-researcher`。其产出是一份需求文档，涵盖产品决策、范围和成功标准，有意排除实现细节。

**ce:plan** 收集*实现上下文*（如何构建）。它**始终**在第 1.1 阶段分派 `repo-research-analyst`（技术、架构、模式）和 `learnings-researcher`。这些产出包括：技术栈版本、架构模式、约定、文件路径，以及来自 `docs/solutions/` 的制度知识。这 feeding 计划文档的 Context & Research、Patterns to Follow、Files 和 Key Technical Decisions 章节。`repo-research-analyst` 的输出还驱动第 1.2 阶段关于是否需要外部研究智能体的决策。

**ce:work** **不会**独立收集研究上下文。它读取计划文档并使用其中嵌入的研究发现来指导实现。对于裸提示词（无计划），它执行轻量级内联扫描——不分派智能体。计划文档**就是**从 ce:plan 的研究传递到 ce:work 的交接机制。

当 ce:plan 收到来自 ce:brainstorm 的 origin 文档时，它将其作为主要输入读取（第 0.3 阶段），但仍会运行其研究智能体，因为它们收集的是分类上不同的信息。

## 为什么这很重要

- **防止错误优化。** 如果不理解信息类型的分离，贡献者可能会在存在 brainstorm 文档时跳过 ce:plan 的研究智能体，破坏计划产出实现就绪指导的能力。
- **明确何时透传优化是合理的。** Slack researcher 是真正的冗余：ce:brainstorm 和 ce:plan 都为重叠的信息分派了同一个智能体。修复方法是传递现有上下文，让智能体专注于缺口。对于 `repo-research-analyst` 和 `learnings-researcher`，不存在这样的冗余，因为只有 ce:plan 分派它们。
- **保护计划文档作为唯一交接产物的角色。** ce:work 依赖于计划包含完整的实现上下文。如果跳过 ce:plan 的研究智能体，ce:work 会收到不完整的计划并必须即兴发挥。

## 何时应用

- 当评估管道各阶段的研究智能体调用是否冗余时——检查是否有多个阶段为重叠的信息类型分派同一个智能体。
- 当添加新的研究智能体时——分类它收集的是产品上下文（brainstorm）、实现上下文（plan）还是执行上下文（work），并仅从匹配的阶段分派。
- 当考虑类似 Slack 模式的透传优化时——前提是**两个**阶段独立分派同一个智能体。如果只有一个阶段分派该智能体，则无需优化。

## 示例

**无需优化（本案例）：**
ce:plan 即使在存在 brainstorm 文档时也总是调用 `repo-research-analyst`。ce:brainstorm 也调用它吗？不——brainstorm 只执行内联的、以产品为中心的扫描。调用不是冗余的；无需更改。

**优化合理（Slack 模式）：**
ce:brainstorm 和 ce:plan 都分派了 `slack-researcher`。修复：当 ce:plan 在 origin 文档中找到 Slack 上下文时，将其传递给 `slack-researcher`，让智能体专注于缺口。智能体仍被调用——只是从一个更好的基线开始。

**反模式——错误地跳过智能体：**
当存在 origin 文档时从 ce:plan 中移除 `repo-research-analyst`，理由是"brainstorm 已经扫描过仓库了"。 resulting 计划缺乏架构模式、文件路径和约定细节。ce:work 产出的代码会忽略现有模式。

**新智能体的正确阶段放置：**
一个识别库版本和兼容性约束的"dependency-analyzer"智能体收集实现上下文（HOW）。它属于 ce:plan 的第 1.1 阶段，而不是 ce:brainstorm。ce:work 将通过计划文档消费其发现。

## 相关

- `docs/solutions/skill-design/pass-paths-not-content-to-subagents-2026-03-26.md` -- 相关的智能体分派优化模式（token 效率，而非去重）
- `docs/solutions/skill-design/beta-skills-framework.md` -- 记录管道链（注意：管道描述已过时，引用了已合并到 `ce:plan` 的 `deepen-plan`）
- `tmchow/slack-analyst-agent` 上的 commit f7a14b76 -- 引发本次分析的 Slack researcher 透传优化
- GitHub issue #492 -- `repo-research-analyst` 自递归 bug（已修复，独立问题）
