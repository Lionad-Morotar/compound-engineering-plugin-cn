# YAML Frontmatter Schema

本目录下的 `schema.yaml` 是 `ce:compound` 编写的 `docs/solutions/` frontmatter 的规范契约。

本文件作为快速参考，涵盖：
- 必填字段
- 枚举值
- 验证预期
- 分类映射
- 轨道分类（bug vs knowledge）

## 轨道

`problem_type` 决定适用哪个**轨道**。每个轨道有不同的必填和可选字段。

| 轨道 | problem_types | 描述 |
|------|--------------|------|
| **Bug** | `build_error`, `test_failure`, `runtime_error`, `performance_issue`, `database_issue`, `security_issue`, `ui_bug`, `integration_issue`, `logic_error` | 已诊断并修复的缺陷和故障 |
| **知识** | `best_practice`, `documentation_gap`, `workflow_issue`, `developer_experience` | 实践、模式、工作流改进和文档 |

## 必填字段（两个轨道通用）

- **module**：受影响的模块或区域
- **date**：ISO 日期格式 `YYYY-MM-DD`
- **problem_type**：上表 Tracks 中列出的值之一
- **component**：`rails_model`、`rails_controller`、`rails_view`、`service_object`、`background_job`、`database`、`frontend_stimulus`、`hotwire_turbo`、`email_processing`、`brief_system`、`assistant`、`authentication`、`payments`、`development_workflow`、`testing_framework`、`documentation`、`tooling` 之一
- **severity**：`critical`、`high`、`medium`、`low` 之一

## Bug 轨道字段

必填：
- **symptoms**：YAML 数组，包含 1-5 个可观察症状（错误、异常行为）
- **root_cause**：`missing_association`、`missing_include`、`missing_index`、`wrong_api`、`scope_issue`、`thread_violation`、`async_timing`、`memory_leak`、`config_error`、`logic_error`、`test_isolation`、`missing_validation`、`missing_permission`、`missing_workflow_step`、`inadequate_documentation`、`missing_tooling`、`incomplete_setup` 之一
- **resolution_type**：`code_fix`、`migration`、`config_change`、`test_fix`、`dependency_update`、`environment_setup`、`workflow_improvement`、`documentation_update`、`tooling_addition`、`seed_data_update` 之一

## 知识轨道字段

除通用必填字段外，无额外必填字段。以下所有字段均为可选：

- **applies_when**：此指导适用的条件或情境
- **symptoms**：促使产生此指导的可观察缺口或摩擦
- **root_cause**：根本原因，如有具体原因
- **resolution_type**：变更类型，如适用

## 可选字段（两个轨道通用）

- **related_components**：涉及的其他组件
- **tags**：搜索关键词，小写且用连字符分隔

## 可选字段（仅限 bug 轨道）

- **rails_version**：Rails 版本，格式为 `X.Y.Z`

## 向后兼容性

在轨道系统之前创建的文档可能在知识类型 problem_type 上包含 `symptoms`/`root_cause`/`resolution_type`。这些是有效的遗留文档：

- 知识轨道文档上存在 bug 轨道字段是无害的。除非文档因其他原因正在重写，否则不要在 refresh 期间删除它们。
- 创建**新**文档时，请遵循上述轨道规则。

## 分类映射

- `build_error` -> `docs/solutions/build-errors/`
- `test_failure` -> `docs/solutions/test-failures/`
- `runtime_error` -> `docs/solutions/runtime-errors/`
- `performance_issue` -> `docs/solutions/performance-issues/`
- `database_issue` -> `docs/solutions/database-issues/`
- `security_issue` -> `docs/solutions/security-issues/`
- `ui_bug` -> `docs/solutions/ui-bugs/`
- `integration_issue` -> `docs/solutions/integration-issues/`
- `logic_error` -> `docs/solutions/logic-errors/`
- `developer_experience` -> `docs/solutions/developer-experience/`
- `workflow_issue` -> `docs/solutions/workflow-issues/`
- `best_practice` -> `docs/solutions/best-practices/`
- `documentation_gap` -> `docs/solutions/documentation-gaps/`

## 验证规则

1. 使用 Tracks 表从 `problem_type` 确定轨道。
2. 所有共享必填字段必须存在。
3. Bug 轨道必填字段（`symptoms`、`root_cause`、`resolution_type`）必须在 bug 轨道文档中存在。
4. 知识轨道文档除通用必填字段外，无额外必填字段。
5. 现有知识轨道文档上的 bug 轨道字段是无害的（参见向后兼容性）。
6. 枚举字段必须完全匹配允许值。
7. 数组字段必须遵守最小/最大项数限制。
8. `date` 必须匹配 `YYYY-MM-DD`。
9. `rails_version` 如存在，必须匹配 `X.Y.Z`，且仅适用于 bug 轨道文档。
