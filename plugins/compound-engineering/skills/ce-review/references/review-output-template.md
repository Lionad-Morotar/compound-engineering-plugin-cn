# Code Review Output Template

在呈现综合审查发现时，使用此**精确格式**。发现按严重级别分组，而不是按审查者分组。

**重要：** 使用管道分隔的 markdown 表格（`| col | col |`）。不要使用 ASCII 框线字符。

## 示例

```markdown
## Code Review Results

**Scope:** merge-base with the review base branch -> working tree (14 files, 342 lines)
**Intent:** Add order export endpoint with CSV and JSON format support
**Mode:** autofix

**Reviewers:** correctness, testing, maintainability, security, api-contract
- security -- new public endpoint accepts user-provided format parameter
- api-contract -- new /api/orders/export route with response schema

### P0 -- Critical

| # | File | Issue | Reviewer | Confidence | Route |
|---|------|-------|----------|------------|-------|
| 1 | `orders_controller.rb:42` | User-supplied ID in account lookup without ownership check | security | 0.92 | `gated_auto -> downstream-resolver` |

### P1 -- High

| # | File | Issue | Reviewer | Confidence | Route |
|---|------|-------|----------|------------|-------|
| 2 | `export_service.rb:87` | Loads all orders into memory -- unbounded for large accounts | performance | 0.85 | `safe_auto -> review-fixer` |
| 3 | `export_service.rb:91` | No pagination -- response size grows linearly with order count | api-contract, performance | 0.80 | `manual -> downstream-resolver` |

### P2 -- Moderate

| # | File | Issue | Reviewer | Confidence | Route |
|---|------|-------|----------|------------|-------|
| 4 | `export_service.rb:45` | Missing error handling for CSV serialization failure | correctness | 0.75 | `safe_auto -> review-fixer` |

### P3 -- Low

| # | File | Issue | Reviewer | Confidence | Route |
|---|------|-------|----------|------------|-------|
| 5 | `export_helper.rb:12` | Format detection could use early return instead of nested conditional | maintainability | 0.70 | `advisory -> human` |

### Applied Fixes

- `safe_auto`: Added bounded export pagination guard and CSV serialization failure test coverage in this run

### Residual Actionable Work

| # | File | Issue | Route | Next Step |
|---|------|-------|-------|-----------|
| 1 | `orders_controller.rb:42` | Ownership check missing on export lookup | `gated_auto -> downstream-resolver` | Create residual todo and require explicit approval before behavior change |
| 2 | `export_service.rb:91` | Pagination contract needs a broader API decision | `manual -> downstream-resolver` | Create residual todo with contract and client impact details |

### Pre-existing Issues

| # | File | Issue | Reviewer |
|---|------|-------|----------|
| 1 | `orders_controller.rb:12` | Broad rescue masking failed permission check | correctness |

### Learnings & Past Solutions

- [Known Pattern] `docs/solutions/export-pagination.md` -- previous export pagination fix applies to this endpoint

### Agent-Native Gaps

- New export endpoint has no CLI/agent equivalent -- agent users cannot trigger exports

### Schema Drift Check

- Clean: schema.rb changes match the migrations in scope

### Deployment Notes

- Pre-deploy: capture baseline row counts before enabling the export backfill
- Verify: `SELECT COUNT(*) FROM exports WHERE status IS NULL;` should stay at `0`
- Rollback: keep the old export path available until the backfill has been validated

### Coverage

- Suppressed: 2 findings below 0.60 confidence
- Residual risks: No rate limiting on export endpoint
- Testing gaps: No test for concurrent export requests

---

> **Verdict:** Ready with fixes
>
> **Reasoning:** 1 critical auth bypass must be fixed. The memory/pagination issues (P1) should be addressed for production safety.
>
> **Fix order:** P0 auth bypass -> P1 memory/pagination -> P2 error handling if straightforward
```

## Anti-patterns

不要生成如下输出。以下是错误的：

```markdown
Findings

Sev: P1
File: foo.go:42
Issue: Some problem description
Reviewer(s): adversarial
Confidence: 0.85
Route: advisory -> human
────────────────────────────────────────
Sev: P2
File: bar.go:99
Issue: Another problem
```

这失败的原因是：没有管道分隔表格、没有按严重级别分组的 `###` 标题、使用了框线水平分隔线、没有编号发现、没有 `## Code Review Results` 标题，且裁决不在块引用中。始终使用上面的表格格式。

## Formatting Rules

- **管道分隔的 markdown 表格**用于发现 —— 绝不用 ASCII 框线字符或每个发现之间的水平分隔线（报告级别的 `---` 在裁决前仍然是必需的）
- **按严重级别分组** —— `### P0 -- Critical`、`### P1 -- High`、`### P2 -- Moderate`、`### P3 -- Low`。省略空的严重级别。
- **始终包含 file:line 位置**用于代码审查问题
- **Reviewer 列**显示哪个（些）persona 标记了该问题。多个审查者 = 跨审查者一致。
- **Confidence 列**显示该发现的置信度分数
- **Route 列**显示综合处理决策，格式为 ``<autofix_class> -> <owner>``。
- **标题包含**范围、意图和审查者团队，以及每个条件性的理由
- **Mode 行** —— 包含 `interactive`、`autofix`、`report-only` 或 `headless`
- **Applied Fixes 章节** —— 仅当本次审查调用中运行了修复阶段时才包含
- **Residual Actionable Work 章节** —— 仅当存在未解决的可操作发现被移交给后续工作时才包含
- **Pre-existing 章节** —— 单独的表格，无 confidence 列（这些仅作参考）
- **Learnings & Past Solutions 章节** —— learnings-researcher 的结果，带有指向 docs/solutions/ 文件的链接
- **Agent-Native Gaps 章节** —— agent-native-reviewer 的结果。如果没有发现缺口，则省略。
- **Schema Drift Check 章节** —— schema-drift-detector 的结果。如果智能体未运行，则省略。
- **Deployment Notes 章节** —— deployment-verification-agent 的关键检查清单项。如果智能体未运行，则省略。
- **Coverage 章节** —— 被抑制的数量、残余风险、测试缺口、失败的审查者
- **Summary 使用块引用**用于裁决、理由和修复顺序
- **水平分隔线** (`---`) 将发现与裁决分开
- **`###` 标题**用于每个章节 —— 绝不用纯文本标题

## Headless Mode Format

在 `mode:headless` 下，用结构化文本信封替代交互式的管道分隔表格报告。headless 格式在 SKILL.md 的 `### Headless output format` 章节中定义。与交互式格式的关键区别：

- **无管道分隔表格。** 发现使用 `[severity][autofix_class -> owner] File: <file:line> -- <title>` 行格式，带有缩进的 Why/Evidence/Suggested fix 行。
- **发现按 autofix_class 分组**（gated-auto、manual、advisory），而不是按严重级别。每组内按严重级别排序。
- **裁决在头部**（输出顶部），以便程序化调用者首先获取它。
- **`Artifact:` 行**在元数据头部中给出完整运行产物的路径。
- **`[needs-verification]` 标记**用于 `requires_verification: true` 的发现。
- **每条发现包含 Evidence 行**。
- **完成信号：** 最后一行为 "Review complete"。
