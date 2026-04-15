---
title: "ce:work-beta 升级需要手动交接清理和契约迁移"
category: skill-design
date: 2026-03-31
module: plugins/compound-engineering/skills
component: SKILL.md
tags:
  - skill-design
  - beta-testing
  - workflow
  - rollout-safety
severity: medium
description: "升级 ce:work-beta 不仅仅是复制 SKILL.md 内容：stable 交接、契约测试、beta 专用措辞和计划中立性必须同时翻转。"
related:
  - docs/solutions/skill-design/beta-skills-framework.md
  - docs/solutions/skill-design/beta-promotion-orchestration-contract.md
---

## 问题

`ce:work-beta` 被设计为手动调用的 beta skill。在 beta 期间，`ce:plan`、`ce:brainstorm`、`lfg`、`slfg` 和其他工作流交接仍然指向 stable `ce:work`，这样仓库就无需同时支持两条执行路径。

这意味着将 `ce:work-beta` 升级为 stable 不仅仅是内容复制。发布会同时翻转多个契约：

- 活跃实现面从 `ce:work-beta` 移动到 `ce:work`
- beta 专属的手动调用注意事项会变成错误的
- 计划器和工作流交接可以开始承认升级后的路径
- 测试需要断言 stable 面，而不是 beta 面

如果这些变更没有一起完成，仓库最终会教授错误的 skill、保留过时的 beta 注意事项，或维护重复且会分化的活跃路径。

## 当前 Beta 限制

在 beta 期间，预期行为是：

- `ce:work-beta` 包含实验性实现
- 用户在需要新行为时手动调用 `ce:work-beta`
- `ce:plan` 保持中立，继续提供 stable `ce:work`
- 工作流编排器继续指向 stable `ce:work`

这个限制是故意的。它避免了将 beta 专属分支推入每一个计划和编排面。

## 升级检查清单

当 `ce:work-beta` 准备好升级时：

1. 将验证后的实现从 `plugins/compound-engineering/skills/ce-work-beta/SKILL.md` 复制到 `plugins/compound-engineering/skills/ce-work/SKILL.md`。
2. 恢复 `ce:work` 的 stable frontmatter：
   - stable `name:`
   - 不带 `[BETA]` 的 stable 描述
   - 移除 `disable-model-invocation: true`
3. 从升级后的 stable skill 中移除 beta 专属的手动调用措辞。
4. 重构或移除 `ce:work-beta`，使其不再看起来像一个活跃的并行实现：
   - 删除它，或
   - 将其缩减为一个轻量级的重定向/弃用提示
5. 原子性地更新计划和工作流交接：
   - `ce:plan`
   - `ce:brainstorm`
   - 任何其他推荐或调用 `ce:work` 的 skill 或工作流
6. 重新审视计划器措辞，使其在需要时可以安全地提及升级后的 stable 行为。
7. 将契约测试从 beta 面迁移到 stable 面。
8. 重新运行发布验证以及任何测试交接链的工作流级别测试。

## 独特陷阱

### 必须移除手动调用注意事项

Beta skill 故意说明它必须手动调用，且交接仍然指向 stable `ce:work`。升级后，这些措辞就变成错误的，会主动误导用户。

### `ce:plan` 在 beta 期间应保持中立，然后有意翻转

当 beta 仅为手动调用时，`ce:plan` 不应教授 beta 专属的调用细节。升级后，计划器可以承认升级后的 stable 路径，但这应该在升级 PR 中完成，而不是更早。

### 测试所有权必须迁移

在 beta 期间，契约测试应断言 `ce:work-beta` 上的委托行为。升级后，这些断言属于 `ce:work`。只复制 skill 内容而不移动测试会导致错误的表面受到保护。

### 不要留下两条活跃的委托路径

如果升级后 `ce:work` 和 `ce:work-beta` 都保留活跃的委托逻辑，它们会分化。升级最终应只留下一个规范的实现面。

### 升级既是 beta-to-stable 变更，也是编排变更

这次升级不寻常，因为 beta skill 被故意隔离在工作流交接之外。因此升级 PR 必须同时做两件事：

- 正常的 beta-to-stable 文件/内容升级
- 现在 stable 面可以拥有该功能后的工作流契约清理

请参阅 `docs/solutions/skill-design/beta-promotion-orchestration-contract.md` 了解调用方更新原则。

## 验证

在合并升级 PR 之前，确认：

- stable `ce:work` 包含实现
- `ce:work-beta` 读起来不再像活跃的实现路径
- stable 路径上没有保留 beta 专属的手动调用注意事项
- 工作流交接指向预期位置
- 契约测试断言正确的表面
- 发布验证通过

## 预防措施

- 将 `ce:work-beta` 升级视为协调的工作流变更，而不仅仅是文本替换。
- 在同一个 PR 中更新 skill 内容、计划器措辞、工作流交接和测试。
- 在 beta 阶段留下像本文档这样持久的记录，以便后续的升级工作不依赖记忆。
