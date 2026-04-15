# 文档审查输出模板

使用此**精确格式**展示综合后的审查结果。结果按严重程度分组，而非按审查者分组。

**重要：** 使用管道分隔的 markdown 表格（`| col | col |`）。不要使用 ASCII 框线字符。

## 示例

```markdown
## 文档审查结果

**文档：** docs/plans/2026-03-15-feat-user-auth-plan.md
**类型：** plan
**审查者：** coherence, feasibility, security-lens, scope-guardian
- security-lens -- 计划添加了带有认证流程的公共 API 端点
- scope-guardian -- 计划包含 15 个需求，分布在 3 个优先级中

已应用 5 项自动修复。4 项待处理发现（2 项错误，2 项遗漏）。

### 自动修复

- 将 "pipeline"/"workflow" 术语统一为 "pipeline"（coherence）
- 修复交叉引用：第 4 节引用了 "Section 3.2"，实际是 "Section 3.1"（coherence）
- 将单元数量从 "6 units" 更新为 "7 units" 以匹配列出的单元（coherence）
- 在 Unit 4 中添加 "update API rate-limit config" 步骤——由 Unit 3 引入的 rate-limit 隐含（feasibility）
- 在测试场景中添加 auth token refresh——Unit 2 的 token 过期处理所需（security-lens）

### P0 -- 必须修复

#### 错误

| # | Section | Issue | Reviewer | Confidence |
|---|---------|-------|----------|------------|
| 1 | Requirements Trace | Goal 提到 "offline support"，但技术方案假设了持续联网 | coherence | 0.92 |

### P1 -- 应该修复

#### 错误

| # | Section | Issue | Reviewer | Confidence |
|---|---------|-------|----------|------------|
| 2 | Scope Boundaries | 12 个单元中有 8 个构建 admin 基础设施；只有 2 个触及 stated goal | scope-guardian | 0.80 |

#### 遗漏

| # | Section | Issue | Reviewer | Confidence |
|---|---------|-------|----------|------------|
| 3 | Implementation Unit 3 | 计划提议自定义认证，但未提及现有 Devise 设置或迁移路径 | feasibility | 0.85 |

### P2 -- 建议修复

#### 遗漏

| # | Section | Issue | Reviewer | Confidence |
|---|---------|-------|----------|------------|
| 4 | API Design | 公共 webhook 端点未提及 rate limiting | security-lens | 0.75 |

### 残余关切

| # | Concern | Source |
|---|---------|--------|
| 1 | Phase 2 数据变更的迁移回滚策略未涉及 | feasibility |

### 延后问题

| # | Question | Source |
|---|---------|--------|
| 1 | API 是否应从发布起就使用版本化端点？ | feasibility, security-lens |

### 覆盖情况

| Persona | Status | Findings | Auto | Present | Residual |
|---------|--------|----------|------|---------|----------|
| coherence | completed | 4 | 3 | 1 | 0 |
| feasibility | completed | 2 | 1 | 1 | 1 |
| security-lens | completed | 2 | 1 | 1 | 0 |
| scope-guardian | completed | 1 | 0 | 1 | 0 |
| product-lens | not activated | -- | -- | -- | -- |
| design-lens | not activated | -- | -- | -- | -- |
```

## 区块规则

- **摘要行**：始终出现在审查者列表之后。格式："已应用 N 项自动修复。K 项待处理发现（X 项错误，Y 项遗漏）。" 省略任何为零的从句。
- **自动修复**：列出所有已自动应用的修复（auto 类）。每项修复需包含足够细节以传达实质内容——尤其是添加内容或触及文档含义的修复。如果没有则省略该区块。
- **P0-P3 区块**：仅包含有发现的区块。省略空的严重级别。在每个严重级别内，分为 **Errors** 和 **Omissions** 子标题。如果该严重级别没有对应类型，则省略该子标题。
- **残余关切**：置信度低于阈值但通过跨智能体佐证被提升的发现，以及未被提升的残余风险。如果没有则省略。
- **延后问题**：留给后续工作流阶段的问题。如果没有则省略。
- **覆盖情况**：始终包含。所有计数均为**综合后**数据。**Findings** 必须精确等于 Auto + Present 之和——如果去重将某个发现合并到多个 persona 中，将其归因于置信度最高的 persona 并减少其他 persona 的计数。**Residual** = 该 persona 原始输出中 `residual_risks` 的数量（不是残余关切区块中被提升的子集）。
