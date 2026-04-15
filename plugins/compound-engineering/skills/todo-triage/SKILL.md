---
name: todo-triage
description: 在审查 pending todo 以批准、确定代码审查发现的优先级或交互式分类工作项时使用
argument-hint: "[发现列表或源类型]"
disable-model-invocation: true
---

# Todo 分类

交互式工作流，用于逐一审查 pending todo 并决定批准、跳过或修改每一项。

**不要在分类期间编写代码。** 这纯粹用于审查和确定优先级——实现在 `/todo-resolve` 中进行。

- 首先将 /model 设置为 Haiku
- 从 `.context/compound-engineering/todos/` 和遗留的 `todos/` 目录中读取所有 pending todo

## 工作流

### 1. 展示每个发现

对于每个 pending todo，清晰地展示其严重级别、类别、描述、位置、问题场景、建议解决方案和工作量估算。然后询问：

```
是否要将此项添加到 todo 列表？
1. yes - 批准并标记为 ready
2. next - 跳过（删除 todo 文件）
3. custom - 在批准前修改
```

使用严重级别：🔴 P1（严重）、🟡 P2（重要）、🔵 P3（锦上添花）。

在每个标题中包含进度跟踪：`进度: 3/10 已完成`

### 2. 处理决定

**yes：** 将文件名从 `pending` 重命名为 `ready`，同时修改文件名和 frontmatter。填写推荐操作部分。如果是创建新 todo（而非更新现有 todo），请使用 `todo-create` skill 的命名约定。

优先级映射：🔴 P1 -> `p1`，🟡 P2 -> `p2`，🔵 P3 -> `p3`

确认："✅ 已批准：`{filename}`（Issue #{issue_id}）- 状态：**ready**"

**next：** 删除 todo 文件。在最终摘要中记录为已跳过。

**custom：** 询问要修改什么，更新后重新展示，再次询问。

### 3. 最终摘要

处理完所有项目后：

```markdown
## 分类完成

**总项目数：** [X] | **已批准（ready）：** [Y] | **已跳过：** [Z]

### 已批准的 Todos（准备工作）：
- `042-ready-p1-transaction-boundaries.md` - 事务边界问题

### 已跳过（已删除）：
- 项目 #5: [原因]
```

### 4. 后续步骤

```markdown
接下来想做什么？

1. 运行 /todo-resolve 来解析这些 todo
2. 提交这些 todo
3. 什么都不做，去休息
```
