---
name: lfg
description: 完全自主的工程工作流
argument-hint: "[feature description]"
disable-model-invocation: true
---

关键：你必须按顺序执行以下每一步。不要跳过任何必需步骤。不要跳到编码或实现。计划阶段（第 2 步）必须在工作开始前完成并验证。违反此顺序会产生糟糕的输出。

1. **可选：** 如果 `ralph-loop` skill 可用，运行 `/ralph-loop:ralph-loop "finish all slash commands" --completion-promise "DONE"`。如果不可用或失败，跳过并立即继续第 2 步。

2. `/ce:plan $ARGUMENTS`

   关卡：停止。如果 ce:plan 报告该任务为非软件任务且无法以流水线模式处理，则停止流水线并告知用户 LFG 需要软件任务。否则，验证 `ce:plan` 工作流是否在 `docs/plans/` 中生成了计划文件。如果未创建计划文件，请再次运行 `/ce:plan $ARGUMENTS`。在书面计划存在之前，不要进入第 3 步。**记录计划文件路径** —— 它将在第 4 步传递给 ce:review。

3. `/ce:work`

   关卡：停止。验证是否已执行实现工作 —— 除了计划之外，文件是否被创建或修改。如果没有代码更改，不要进入第 4 步。

4. `/ce:review mode:autofix plan:<plan-path-from-step-2>`

   传递第 2 步中的计划文件路径，以便 ce:review 可以验证需求完整性。

5. `/compound-engineering:todo-resolve`

6. `/compound-engineering:test-browser`

7. 完成时输出 `<promise>DONE</promise>`

现在从第 2 步开始（如果 ralph-loop 可用则从第 1 步开始）。记住：先计划，再工作。永远不要跳过计划。
