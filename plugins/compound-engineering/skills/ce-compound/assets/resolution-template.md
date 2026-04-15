# 解决方案模板

根据 problem_type 所属 track 选择对应模板（参见 `references/schema.yaml`）。

---

## Bug Track 模板

用于：`build_error`、`test_failure`、`runtime_error`、`performance_issue`、`database_issue`、`security_issue`、`ui_bug`、`integration_issue`、`logic_error`

```markdown
---
title: [清晰的问题标题]
date: [YYYY-MM-DD]
category: [docs/solutions 子目录]
module: [模块或区域]
problem_type: [schema enum]
component: [schema enum]
symptoms:
  - [可观察的症状 1]
root_cause: [schema enum]
resolution_type: [schema enum]
severity: [schema enum]
tags: [keyword-one, keyword-two]
---

# [清晰的问题标题]

## Problem
[1-2 句话描述问题及其对用户的影响]

## Symptoms
- [可观察的症状或错误]

## What Didn't Work
- [尝试过的修复及其失败原因]

## Solution
[实际生效的修复，必要时包含代码片段]

## Why This Works
[根本原因解释，以及修复为何能解决它]

## Prevention
- [具体的实践、测试或防护措施]

## Related Issues
- [相关文档或 issue，如有]
```

---

## Knowledge Track 模板

用于：`best_practice`、`documentation_gap`、`workflow_issue`、`developer_experience`

```markdown
---
title: [清晰、描述性的标题]
date: [YYYY-MM-DD]
category: [docs/solutions 子目录]
module: [模块或区域]
problem_type: [schema enum]
component: [schema enum]
severity: [schema enum]
applies_when:
  - [适用条件]
tags: [keyword-one, keyword-two]
---

# [清晰、描述性的标题]

## Context
[产生此指导的情境、缺口或摩擦点]

## Guidance
[实践、模式或建议，必要时包含代码示例]

## Why This Matters
[遵循或不遵循此指导的理由和影响]

## When to Apply
- [适用条件或情境]

## Examples
[具体的 before/after 或使用示例，展示实践的实际应用]

## Related
- [相关文档或 issue，如有]
```
