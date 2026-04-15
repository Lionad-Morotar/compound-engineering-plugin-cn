---
title: "Beta 到 stable 的升级必须原子性地更新编排调用方"
category: skill-design
date: 2026-03-23
module: plugins/compound-engineering/skills
component: SKILL.md
tags:
  - skill-design
  - beta-testing
  - rollout-safety
  - orchestration
severity: medium
description: "当把一个 beta skill 升级为 stable 时，要在同一个 PR 中更新所有编排调用方，使它们传递正确的模式标志，而不是继承默认值。"
related:
  - docs/solutions/skill-design/beta-skills-framework.md
---

## 问题

当一个 beta skill 引入了新的调用语义（例如显式的模式标志），直接将其升级为 stable 而不更新编排调用方时，这些调用方会静默继承错误的默认行为。

## 解决方案

将升级视为编排契约的变更，而不仅仅是文件重命名。

1. 用升级后的内容替换 stable skill
2. 在同一个 PR 中更新每一个调用该 skill 的工作流
3. 在每个调用点硬编码预期的模式，而不是依赖默认值
4. 添加或更新契约测试，使编排假设可执行化

## 应用实例：ce:review-beta -> ce:review（2026-03-24）

这个模式在将 `ce:review-beta` 升级为 stable 时得到了应用。调用方契约如下：

- `lfg` -> `/ce:review mode:autofix`
- `slfg` 并行阶段 -> `/ce:review mode:report-only`
- `tests/review-skill-contract.test.ts` 中的契约测试强制要求这些模式标志

## 预防措施

- 当一个 beta skill 改变了调用语义时，其升级计划必须将调用方更新作为一等实现单元
- 升级 PR 应该是原子的：在同一个分支中升级 skill 并更新编排器
- 为升级后的调用点添加契约覆盖，以便未来的重构不会静默丢弃必需的模式标志
- 不要依赖“以后记得”来处理编排模式变更；将它们编码到文档、计划和测试中
