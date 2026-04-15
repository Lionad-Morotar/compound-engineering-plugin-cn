# 解决方案模板

根据 problem_type 所属轨道选择对应模板（参见 `references/schema.yaml`）。

---

## Bug 轨道模板

适用于：`build_error`、`test_failure`、`runtime_error`、`performance_issue`、`database_issue`、`security_issue`、`ui_bug`、`integration_issue`、`logic_error`

```markdown
---
title: [清晰的问题标题]
date: [YYYY-MM-DD]
category: [docs/solutions 子目录]
module: [模块或区域]
problem_type: [schema 枚举值]
component: [schema 枚举值]
symptoms:
  - [可观察的症状 1]
root_cause: [schema 枚举值]
resolution_type: [schema 枚举值]
severity: [schema 枚举值]
tags: [keyword-one, keyword-two]
---

# [清晰的问题标题]

## 问题
[1-2 句话描述问题及其对用户可见的影响]

## 症状
- [可观察的症状或错误]

## 未生效的尝试
- [尝试过的修复方法及其失败原因]

## 解决方案
[最终生效的修复，必要时包含代码片段]

## 为什么有效
[根本原因解释以及修复方法为何能解决它]

## 预防措施
- [具体的实践、测试或防护机制]

## 相关问题
- [相关文档或 issue，如有]
```

---

## 知识轨道模板

适用于：`best_practice`、`documentation_gap`、`workflow_issue`、`developer_experience`

```markdown
---
title: [清晰、描述性的标题]
date: [YYYY-MM-DD]
category: [docs/solutions 子目录]
module: [模块或区域]
problem_type: [schema 枚举值]
component: [schema 枚举值]
severity: [schema 枚举值]
applies_when:
  - [适用条件]
tags: [keyword-one, keyword-two]
---

# [清晰、描述性的标题]

## 背景
[促使产生此指导的情境、缺口或摩擦]

## 指导
[实践、模式或建议，必要时包含代码示例]

## 重要性
[遵循或不遵循此指导的理由和影响]

## 适用时机
- [适用条件或情境]

## 示例
[具体的 before/after 或用例示例，展示实践的实际应用]

## 相关
- [相关文档或 issue，如有]
```
