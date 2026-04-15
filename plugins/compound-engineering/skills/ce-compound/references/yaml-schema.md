# YAML Frontmatter Schema

本目录中的 `schema.yaml` 是 `ce:compound` 编写的 `docs/solutions/` frontmatter 的规范契约。

将本文件作为以下内容的快速参考：
- 必填字段
- 枚举值
- 校验预期
- 分类映射
- track 分类（bug vs knowledge）

## Tracks

`problem_type` 决定适用哪个 **track**。每个 track 有不同的必填和可选字段。

| Track | problem_types | 描述 |
|-------|--------------|-------------|
| **Bug** | `build_error`, `test_failure`, `runtime_error`, `performance_issue`, `database_issue`, `security_issue`, `ui_bug`, `integration_issue`, `logic_error` | 已诊断并修复的缺陷和故障 |
| **Knowledge** | `best_practice`, `documentation_gap`, `workflow_issue`, `developer_experience` | 实践、模式、工作流改进和文档 |

## 必填字段（两个 track 通用）

- **module**：受影响的模块或区域
- **date**：ISO 日期格式 `YYYY-MM-DD`
- **problem_type**：Tracks 表格中列出的值之一
- **component**：`rails_model`、`rails_controller`、`rails_view`、`service_object`、`background_job`、`database`、`frontend_stimulus`、`hotwire_turbo`、`email_processing`、`brief_system`、`assistant`、`authentication`、`payments`、`development_workflow`、`testing_framework`、`documentation`、`tooling` 之一
- **severity**：`critical`、`high`、`medium`、`low` 之一

## Bug Track 字段

必填：
- **symptoms**：YAML 数组，包含 1-5 个可观察的症状（错误、异常行为）
- **root_cause**：`missing_association`、`missing_include`、`missing_index`、`wrong_api`、`scope_issue`、`thread_violation`、`async_timing`、`memory_leak`、`config_error`、`logic_error`、`test_isolation`、`missing_validation`、`missing_permission`、`missing_workflow_step`、`inadequate_documentation`、`missing_tooling`、`incomplete_setup` 之一
- **resolution_type**：`code_fix`、`migration`、`config_change`、`test_fix`、`dependency_update`、`environment_setup`、`workflow_improvement`、`documentation_update`、`tooling_addition`、`seed_data_update` 之一

## Knowledge Track 字段

除通用必填字段外，无额外必填字段。以下所有字段均为可选：

- **applies_when**：此指导适用的条件或情境
- **symptoms**：促使产生此指导的可观察缺口或摩擦点
- **root_cause**：根本原因，如有特定原因
- **resolution_type**：变更类型，如适用

## 可选字段（两个 track 通用）

- **related_components**：涉及的其他组件
- **tags**：搜索关键词，小写并用连字符分隔

## 仅 Bug Track 可选字段

- **rails_version**：`X.Y.Z` 格式的 Rails 版本

## 向后兼容性

在 track 系统之前创建的文档，可能在 knowledge 类型的 problem_type 上包含 `symptoms`/`root_cause`/`resolution_type`。这些是有效的遗留文档：

- 出现在 knowledge-track 文档上的 bug-track 字段是无害的。除非文档因其他原因正在重写，否则在刷新时不要删除它们。
- 创建**新**文档时，请遵循上述 track 规则。

## Category Mapping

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

## Validation Rules

1. 使用 Tracks 表格从 `problem_type` 确定 track。
2. 所有通用必填字段必须存在。
3. Bug-track 必填字段（`symptoms`、`root_cause`、`resolution_type`）必须出现在 bug-track 文档中。
4. Knowledge-track 文档除通用必填字段外，无额外必填字段。
5. 现有 knowledge-track 文档上的 bug-track 字段是无害的（参见向后兼容性）。
6. 枚举字段必须完全匹配允许的值。
7. 数组字段必须遵守最小/最大项目数限制。
8. `date` 必须匹配 `YYYY-MM-DD`。
9. `rails_version` 如存在，必须匹配 `X.Y.Z`，且仅适用于 bug-track 文档。
