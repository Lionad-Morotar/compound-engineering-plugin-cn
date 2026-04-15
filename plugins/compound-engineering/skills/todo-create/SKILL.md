---
name: todo-create
description: Use when creating durable work items, managing todo lifecycle, or tracking findings across sessions in the file-based todo system
disable-model-invocation: true
---

# 基于文件的 Todo 跟踪

## 概述

`.context/compound-engineering/todos/` 目录是一个基于文件的跟踪系统，用于管理代码审查反馈、技术债务、功能需求和工作项。每个 todo 都是一个带有 YAML frontmatter 的 markdown 文件。

> **旧版兼容：** 读取时务必同时检查 `.context/compound-engineering/todos/`（规范路径）和 `todos/`（旧版路径）。写入新 todo 时仅使用规范路径。该目录具有跨会话生命周期 — 不要像临时文件一样清理它。

## 目录路径

| 用途 | 路径 |
|---------|------|
| **规范路径（写入此处）** | `.context/compound-engineering/todos/` |
| **旧版路径（只读）** | `todos/` |

## 文件命名约定

```
{issue_id}-{status}-{priority}-{description}.md
```

- **issue_id**: 顺序编号（001, 002, ...）—— 绝不复用
- **status**: `pending` | `ready` | `complete`
- **priority**: `p1` (关键) | `p2` (重要) | `p3` (锦上添花)
- **description**: kebab-case，简短描述

**示例：** `002-ready-p1-fix-n-plus-1.md`

## 文件结构

每个 todo 都包含 YAML frontmatter 和结构化章节。创建新 todo 时，请使用下面包含的 todo 模板。

```yaml
---
status: ready
priority: p1
issue_id: "002"
tags: [rails, performance]
dependencies: ["001"]     # 此 issue 被哪些 issue 阻塞
---
```

**必需章节：** 问题陈述、发现、 proposed solutions、建议操作（在分类期间填写）、验收标准、工作日志。

**可选章节：** 技术细节、资源、备注。

## 工作流

> **工具偏好：** 使用原生的文件搜索/glob 和内容搜索工具来查找和读取 todo 文件，而不是 shell 命令。仅在原生工具无法替代的操作中使用 shell（`mv`、`mkdir -p`）。

### 创建新 Todo

1. `mkdir -p .context/compound-engineering/todos/`
2. 在两个路径中搜索 `[0-9]*-*.md`，找到最大的数字前缀，加一并补零到 3 位。
3. 使用下面包含的 todo 模板，写入规范路径，文件名为 `{NEXT_ID}-pending-{priority}-{description}.md`。
4. 填写问题陈述、发现、proposed solutions、验收标准和初始工作日志条目。
5. 设置状态：`pending`（需要分类）或 `ready`（预先批准）。

**在以下情况创建 todo：** 工作需要超过约 15 分钟、有依赖关系、需要规划或需要确定优先级。**在以下情况立即执行：** 修复是微不足道、显而易见且自包含的。

### 分类待处理事项

1. 在两个路径中 glob `*-pending-*.md`。
2. 审查每个 todo 的问题陈述、发现和 proposed solutions。
3. 批准：将文件名和 frontmatter 中的 `pending` 重命名为 `ready`，填写建议操作。
4. 推迟：保持为 `pending`。

加载 `todo-triage` skill 以进行交互式审批工作流。

### 管理依赖关系

```yaml
dependencies: ["002", "005"]  # 被这些 issue 阻塞
dependencies: []               # 没有阻塞项
```

检查阻塞项：在两个路径中搜索 `{dep_id}-complete-*.md`。没有匹配结果 = 阻塞项尚未完成。

### 完成 Todo

1. 验证所有验收标准。
2. 用最终会话更新工作日志。
3. 将文件名和 frontmatter 中的 `ready` 重命名为 `complete`。
4. 检查是否有解除阻塞的工作：搜索包含 `dependencies:.*"{issue_id}"` 的文件。

## 与工作流集成

| 触发条件 | 流程 |
|---------|------|
| 代码审查 | `/ce:review` -> 发现 -> `/todo-triage` -> Todos |
| 自主审查 | `/ce:review mode:autofix` -> 剩余 todo -> `/todo-resolve` |
| 代码 TODOs | `/todo-resolve` -> 修复 + 复杂 todo |
| 规划 | 头脑风暴 -> 创建 todo -> 工作 -> 完成 |

## 关键区别

此 skill 管理**持久的、跨会话的工作项**，以 markdown 文件形式保存。对于临时性的会话内步骤跟踪，请使用平台的任务工具（Claude Code 中的 `TaskCreate`/`TaskUpdate`，Codex 中的 `update_plan`）。

---

## Todo 模板

@./assets/todo-template.md
