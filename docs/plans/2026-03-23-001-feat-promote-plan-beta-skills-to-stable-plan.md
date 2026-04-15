---
title: "feat: 将 ce:plan-beta 和 deepen-plan-beta 提升为稳定版"
type: feat
status: completed
date: 2026-03-23
---

# 将 ce:plan-beta 和 deepen-plan-beta 提升为稳定版

## 概述

用已验证的 beta 版本替换稳定的 `ce:plan` 和 `deepen-plan` skill，遵循 `docs/solutions/skill-design/beta-skills-framework.md` 中记录的 9 步提升路径。

## 问题陈述

`ce:plan` 和 `deepen-plan` 的 beta 版本已经过测试，准备提升。它们目前与稳定版本并存，作为带有 `disable-model-invocation: true` 的独立 skill 目录存在，意味着用户必须手动调用它们。提升后，它们将成为所有工作流（包括 `lfg`/`slfg` 编排）的默认选项。

## 拟议方案

严格按照 beta-skills-framework 提升清单，同时应用于两对 skill。

## 实施计划

### 第一阶段：用 beta 内容替换稳定版 SKILL.md 内容

**需修改的文件：**

1. **`skills/ce-plan/SKILL.md`** -- 用 `skills/ce-plan-beta/SKILL.md` 完整替换内容
2. **`skills/deepen-plan/SKILL.md`** -- 用 `skills/deepen-plan-beta/SKILL.md` 完整替换内容

### 第二阶段：恢复稳定版 frontmatter 并移除 beta 标记

**在提升后的 `skills/ce-plan/SKILL.md` 中：**

- 将 `name: ce:plan-beta` 改为 `name: ce:plan`
- 从 description 中移除 `[BETA] ` 前缀
- 移除 `disable-model-invocation: true` 行

**在提升后的 `skills/deepen-plan/SKILL.md` 中：**

- 将 `name: deepen-plan-beta` 改为 `name: deepen-plan`
- 从 description 中移除 `[BETA] ` 前缀
- 移除 `disable-model-invocation: true` 行

### 第三阶段：将所有内部引用从 beta 名称更新为稳定版名称

**在提升后的 `skills/ce-plan/SKILL.md` 中：**

- 所有 `/deepen-plan-beta` 引用改为 `/deepen-plan`
- 所有 `ce:plan-beta` 引用改为 `ce:plan`（标题、正文等）
- 所有 `-beta-plan.md` 文件后缀改为 `-plan.md`
- 示例文件名中使用 `-beta-plan.md` 的改为 `-plan.md`

**在提升后的 `skills/deepen-plan/SKILL.md` 中：**

- 所有 `ce:plan-beta` 引用改为 `ce:plan`
- 所有 `deepen-plan-beta` 引用改为 `deepen-plan`
- 临时目录路径：`deepen-plan-beta` 改为 `deepen-plan`

### 第四阶段：清理 ce-work-beta 的交叉引用

**在 `skills/ce-work-beta/SKILL.md`（第 450 行）中：**

- 删除文本中的 `ce:plan-beta or `，使其仅显示 `ce:plan`

### 第五阶段：删除 beta skill 目录

- 完全删除 `skills/ce-plan-beta/` 目录
- 完全删除 `skills/deepen-plan-beta/` 目录

### 第六阶段：更新 README.md

**在 `plugins/compound-engineering/README.md` 中：**

1. **更新 `ce:plan` 描述**：在工作流命令表（第 81 行）中，将 `Create implementation plans` 改为 `Transform features into structured implementation plans grounded in repo patterns`
2. **更新 `deepen-plan` 描述**：在实用命令表（第 93 行）中，描述已经是 `Stress-test plans and deepen weak sections with targeted research`，与 beta 版本一致 — 核实后保留
3. **删除整个 Beta Skills 小节**（第 156-165 行）：包括 `### Beta Skills` 标题、说明段落、`ce:plan-beta` 和 `deepen-plan-beta` 的表格行，以及 "To test" 行
4. **更新 skill 数量**：组件表中目前为 `40+`。删除 2 个 beta 目录后数量减少。通过 `bun run release:validate` 核实并更新

### 第七阶段：验证

1. **搜索剩余的 `-beta` 引用**：在 `plugins/compound-engineering/` 下对所有文件执行 grep，查找残留的 `plan-beta` 字符串 — 每个命中都是 bug，但 `CHANGELOG.md` 中的历史条目除外（这是预期的，不得修改）
2. **运行 `bun run release:validate`**：检查插件/市场一致性、skill 数量
3. **运行 `bun test`**：确保转换器测试仍然通过（它们使用 skill 名称作为 fixture）
4. **验证 `lfg`/`slfg` 引用**：确认它们引用稳定的 `/ce:plan` 和 `/deepen-plan`（它们已经是 — 无需更改）
5. **验证 `ce:brainstorm` 交接**：确认它交接给稳定的 `/ce:plan`（已经是 — 无需更改）
6. **验证 `ce:work` 兼容性**：提升后的 skill 生成的计划使用 `-plan.md` 后缀，与之前相同

## 变更文件

| 文件 | 操作 | 说明 |
|------|--------|-------|
| `skills/ce-plan/SKILL.md` | 替换 | Beta 内容 + 稳定版 frontmatter |
| `skills/deepen-plan/SKILL.md` | 替换 | Beta 内容 + 稳定版 frontmatter |
| `skills/ce-plan-beta/` | 删除 | 整个目录 |
| `skills/deepen-plan-beta/` | 删除 | 整个目录 |
| `skills/ce-work-beta/SKILL.md` | 编辑 | 在第 450 行移除 `ce:plan-beta or` 引用 |
| `README.md` | 编辑 | 移除 Beta Skills 小节，核实数量和描述 |

## 未变更文件（已确认安全）

这些文件引用稳定的 `ce:plan` 或 `deepen-plan`，由于稳定名称被保留，因此**无需更改**：

- `skills/lfg/SKILL.md` -- 调用 `/ce:plan` 和 `/deepen-plan`
- `skills/slfg/SKILL.md` -- 调用 `/ce:plan` 和 `/deepen-plan`
- `skills/ce-brainstorm/SKILL.md` -- 交接给 `/ce:plan`
- `skills/ce-ideate/SKILL.md` -- 解释流程
- `skills/document-review/SKILL.md` -- 引用 `/ce:plan`
- `skills/ce-compound/SKILL.md` -- 引用 `/ce:plan`
- `skills/ce-review/SKILL.md` -- 引用 `/ce:plan`
- `AGENTS.md` -- 列出 `ce:plan`
- `agents/research/learnings-researcher.md` -- 引用两者
- `agents/research/git-history-analyzer.md` -- 引用 `/ce:plan`
- `agents/review/code-simplicity-reviewer.md` -- 引用 `/ce:plan`
- `plugin.json` / `marketplace.json` -- 没有单个 skill 列表

## 验收标准

- [ ] `skills/ce-plan/SKILL.md` 包含 beta 规划方法（决策优先、分阶段结构化）
- [ ] `skills/deepen-plan/SKILL.md` 包含 beta 深化方法（选择性压力测试、风险加权）
- [ ] 两个提升后的 skill 中均无 `disable-model-invocation`
- [ ] 两个 description 中均无 `[BETA]` 前缀
- [ ] `plugins/compound-engineering/` 下任何文件中均无剩余的 `-beta` 引用
- [ ] `skills/ce-plan-beta/` 和 `skills/deepen-plan-beta/` 目录已删除
- [ ] README 中 Beta Skills 小节已移除
- [ ] `bun run release:validate` 通过
- [ ] `bun test` 通过

## 来源

- **提升清单：** `docs/solutions/skill-design/beta-skills-framework.md`（步骤 1-9）
- **版本规则：** `docs/solutions/plugin-versioning-requirements.md`（不手动提升版本）
