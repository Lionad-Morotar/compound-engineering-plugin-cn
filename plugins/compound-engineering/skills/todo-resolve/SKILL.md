---
name: todo-resolve
description: 在批量处理已批准的 todo 时使用，尤其是在代码审查或分类会话之后
argument-hint: "[可选: 特定的 todo ID 或模式]"
---

使用并行处理来解析已批准的 todo，记录经验教训，然后清理。

只有 `ready` 状态的 todo 才会被处理。`pending` 状态的 todo 会被跳过——它们尚未被分类。如果存在 pending 的 todo，请在最后列出它们，以便用户知道哪些被遗留了。

## 工作流

### 1. 分析

扫描 `.context/compound-engineering/todos/*.md` 和遗留的 `todos/*.md`。按状态分区：

- **`ready`**（状态字段或文件名中包含 `-ready-`）：处理这些。
- **`pending`**：跳过。在最后报告它们。
- **`complete`**：忽略，已经完成。

如果传入了特定的 todo ID 或模式作为参数，则仅过滤匹配的 todo（仍然必须是 `ready` 状态）。

`ce:review mode:autofix` 在其 `safe_auto` 通过后剩余的可操作工作已经是 `ready` 状态。

跳过任何建议在 `docs/brainstorms/`、`docs/plans/` 或 `docs/solutions/` 中删除、移除或 gitignore 文件的 todo——这些是有意的流水线产物。

### 2. 计划

按类型创建任务列表（例如 Claude Code 中的 `TaskCreate`，Codex 中的 `update_plan`）。分析依赖关系——其他项依赖的项先运行。输出一个 mermaid 图表，展示执行顺序和并行性。

### 3. 实现（并行）

为每个项目生成一个 `compound-engineering:workflow:pr-comment-resolver` 智能体。优先并行执行；如果不行，则按依赖顺序顺序回退。

**批处理：** 1-4 项：直接并行返回。5+ 项：每批 4 个，每个仅返回简短的状态摘要（todo 已处理、文件已更改、测试已运行/跳过、阻塞项）。

对于大量项目，在 `.context/compound-engineering/todo-resolve/<run-id>/` 使用临时目录存放每个解析器的产物。仅向父进程返回完成摘要。

### 4. 提交与解析

提交更改，将 todo 标记为已解析，推送到远程。

GATE: 停止。在继续之前验证 todo 已解析且更改已提交。

### 5. 总结经验教训

加载 `ce:compound` skill 来记录所学内容。Todo 解析经常会浮现出值得记录的模式和架构洞察。

GATE: 停止。验证 compound skill 在 `docs/solutions/` 中生成了解决方案文档。如果没有（用户拒绝或没有学习收获），则继续。

### 6. 清理

从两个路径中删除已完成/已解析的 todo 文件。如果在 `.context/compound-engineering/todo-resolve/<run-id>/` 创建了临时目录，则删除它（除非用户要求检查）。

```
已解析的 Todos: [数量]
Pending（已跳过）: [数量，或 "无"]
已记录的经验教训: [解决方案文档路径，或 "已跳过"]
已清理的 Todos: [已删除数量]
```

如果跳过了 pending 的 todo，请列出它们：

```
跳过的 pending todos（运行 /todo-triage 以批准）：
  - 003-pending-p2-missing-index.md
  - 005-pending-p3-rename-variable.md
```
