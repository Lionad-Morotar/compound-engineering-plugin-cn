---
title: "Beta skills 框架：使用 -beta 后缀的并行 skill 以安全发布"
category: skill-design
date: 2026-03-17
module: plugins/compound-engineering/skills
component: SKILL.md
tags:
  - skill-design
  - beta-testing
  - skill-versioning
  - rollout-safety
severity: medium
description: "通过 -beta 后缀与 stable skill 并行试用的模式。涵盖命名、计划文件命名、内部引用和升级路径。"
related:
  - docs/solutions/skill-design/compound-refresh-skill-improvements.md
  - docs/solutions/skill-design/beta-promotion-orchestration-contract.md
---

## 问题

核心工作流 skill 如 `ce:plan` 被深度链式调用（`ce:brainstorm` → `ce:plan` → `ce:work`），并由 `lfg` 和 `slfg` 编排。重写这些 skill 会一次性让所有用户的工作流面临风险。此前没有机制能让用户与 stable 版本并行试用新版本的 skill。

考虑过但否决的替代方案：
- **SKILL.md 中的 beta 开关**，通过配置驱动路由（`compound-engineering.local.md` 中的 `beta: true`）：依赖提示词级别的条件路由，存在指令混合风险，需要集成设置，并增加了 skill 文件本身的复杂度。
- **纯路由 SKILL.md**，两个版本都放在 `references/` 中：增加了文件读取开销，且不必要地重构了 stable skill。
- **独立的 beta 插件**：为临时需求搭建过重的基础设施。

## 解决方案

### 使用 `-beta` 后缀的并行 skill

在 stable skill 旁边创建独立的 skill 目录。每个 beta skill 都是完全独立的副本，拥有自己的 frontmatter、指令和内部引用。

```
skills/
├── ce-plan/SKILL.md           # Stable（不变）
└── ce-plan-beta/SKILL.md      # 新版本
```

### 命名与 frontmatter 约定

- **目录**：`<skill-name>-beta/`
- **Frontmatter 名称**：`<skill:name>-beta`（例如 `ce:plan-beta`）
- **描述**：先写预期的 stable 描述，然后在前面加上 `[BETA]`。这样升级时只需删除前缀，无需重写。
- **`disable-model-invocation: true`**：防止大语言模型自动触发 beta skill。用户通过斜杠命令手动调用。升级到 stable 时删除此字段。
- **计划文件**：使用 `-beta-plan.md` 后缀（例如 `2026-03-17-001-feat-auth-flow-beta-plan.md`），避免覆盖 stable 的计划文件

### 内部引用

Beta skill 必须通过其 beta 名称引用其他 beta skill。例如，如果 `ce:plan` 和 `ce:review` 都有 beta 版本：
- `ce:plan-beta` 引用 `ce:review-beta`（而不是 `ce:review`）
- `ce:review-beta` 引用 `ce:plan-beta`（而不是 `ce:plan`）

### 不变的部分

- Stable skill 完全不受影响
- `lfg`/`slfg` 编排继续使用 stable skill —— 无需修改
- `ce:brainstorm` 仍然交接给 stable `ce:plan` —— 无需修改
- `ce:work` 消费来自任一版本的计划文件（读取文件，不关心是哪个 skill 写的）

### 权衡

**简单性优先于无缝集成。** Beta skill 作为独立的、手动调用的 skill 存在。它们不会被 `ce:brainstorm` 交接或 `lfg`/`slfg` 编排自动触发，除非对这些 skill 进行手术式修改，而在试用期内这不值得。

**预期使用模式：** 用户可以运行 `/ce:plan` 获取 stable 输出，然后在相同输入上运行 `/ce:plan-beta` 来并排比较两份计划文档。`-beta-plan.md` 后缀确保两个输出在 `docs/plans/` 中共存而不冲突。

## 升级路径

当 beta 版本验证通过后：

1. 用 beta skill 内容替换 stable `SKILL.md`
2. 恢复 stable frontmatter：从描述中移除 `[BETA]` 前缀，恢复 stable `name:`
3. 删除 `disable-model-invocation: true`，使大语言模型可以自动触发它
4. 将所有内部引用改回 stable 名称
5. 恢复 stable 计划文件命名约定（从约定中移除 `-beta`）
6. 删除 beta skill 目录
7. 更新 README.md：从 Beta Skills 部分移除，并核对数量
8. 验证 `lfg`/`slfg` 与升级后的 skill 正常工作
9. 验证 `ce:work` 能消费升级后 skill 产生的计划

如果 beta skill 改变了调用契约，升级还必须在同一个 PR 中更新所有编排调用方，而不是依赖 stable 的默认行为。具体示例请参阅 [beta-promotion-orchestration-contract.md](./beta-promotion-orchestration-contract.md)。

## 验证

创建 beta skill 后，搜索其 SKILL.md 中是否引用了它所替换的 stable skill 名称。任何不带 `-beta` 的 stable 名称出现都是遗漏的重命名 —— 会导致输出冲突或路由到错误的 skill。

检查：
- **输出文件路径** 是否使用了 stable 命名约定而非 `-beta` 变体
- **跨 skill 引用** 是否指向了 stable skill 名称而非 beta 对应项
- **用户可见文本**（问题、确认语）是否提到了 stable 路径或名称

## 预防措施

- 添加 beta skill 时，始终在目录名、frontmatter 名称、描述、计划文件命名以及所有内部 skill-to-skill 引用中一致地使用 `-beta` 后缀
- 创建 beta skill 后，运行上述验证检查以捕获文件路径、用户可见文本和跨 skill 引用中的遗漏重命名
- 始终测试 stable skill 完全不受 beta skill 存在的影响
- 保持 beta 和 stable 计划文件后缀不同，以便输出可以共存以供比较
