# Diff Scope Rules

这些规则适用于每一位审查者。它们定义了什么是"你要审查的代码"，什么是预先存在的上下文。

## Scope Discovery

按以下优先级确定要审查的 diff：

1. **用户指定的范围。** 如果调用者传入了 `BASE:`、`FILES:` 或 `DIFF:` 标记，则精确使用该范围。
2. **工作副本变更。** 如果有未暂存或已暂存的变更（`git diff HEAD` 非空），则审查这些变更。
3. **未推送提交与 base 分支的对比。** 如果工作副本是干净的，则审查 `git diff $(git merge-base HEAD <base>)..HEAD`，其中 `<base>` 是默认分支（main 或 master）。

SKILL.md 中的范围步骤负责发现并将解析后的 diff 传递给你。你不需要自己运行 git 命令。

## Finding Classification Tiers

你报告的每一个发现都根据它与 diff 的关系分为三个层级之一：

### Primary（直接变更的代码）

diff 中添加或修改的行。这是你的主要关注点。以完整信心针对这些行报告发现。

### Secondary（紧邻的周围代码）

与变更行位于同一函数、方法或块中的未变更代码。如果某个变更引入的 bug 只有通过阅读周围上下文才能发现，请报告它 —— 但要注意该问题存在于新代码与现有代码的交互中。

### Pre-existing（与本次 diff 无关）

diff 未触及且未与之交互的未变更代码中的问题。在你的输出中将其标记为 `"pre_existing": true`。它们会被单独报告，不计入审查裁决。

**规则：** 如果你会在一个不包含周围文件的相同 diff 上标记出同样的问题，那它就是 pre-existing。如果 diff 使该问题*新变得相关*（例如，一个新的调用方命中了一个现有的有 bug 的函数），那它就是 secondary。
