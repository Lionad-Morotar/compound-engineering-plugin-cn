---
title: 使用 .local.md 模式简化插件设置
type: feat
date: 2026-02-08
---

# 简化插件设置

## 概述

将 486 行的 `/compound-engineering-setup` 向导和 JSON 配置替换为 `.local.md` 插件设置模式。让智能体配置变得极其简单：用户直接编辑的 YAML frontmatter 文件，加上一个生成模板的轻量级设置命令。

## 问题陈述

当前分支（`feat/compound-engineering-setup`）包含：
- 一个 486 行的设置命令，带有快速/高级/最小模式、添加/移除循环、自定义智能体发现
- JSON 配置文件（`.claude/compound-engineering.json`）—— 不是插件设置约定
- 需要在 4 个工作流命令中重复的配置加载样板代码
- 对于 "哪些智能体应该评审我的代码？" 这个问题过度设计

与此同时，main 上的工作流命令有硬编码的智能体列表，无法按项目自定义。

## 建议方案

使用 `.claude/compound-engineering.local.md` 配合 YAML frontmatter。三个简单改动：

1. **重写 `setup.md`**（486 → ~60 行）—— 检测项目类型，创建模板文件
2. **为工作流命令添加配置读取**（每个约 5 行）—— 读取文件，回退到默认值
3. **配置是可选的** —— 通过自动检测，没有配置也能正常工作

### 设置文件格式

```markdown
---
review_agents: [kieran-rails-reviewer, code-simplicity-reviewer, security-sentinel]
plan_review_agents: [kieran-rails-reviewer, code-simplicity-reviewer]
---

# 评审上下文

任何额外的评审智能体说明放在这里。
重点关注 N+1 查询 —— 我们在 brief 系统中出过问题。
跳过内部管理页面的智能体原生检查。
```

就是这样。没有 `conditionalAgents`，没有 `options`，没有 `customAgents` 映射。条件智能体（migration、frontend、architecture、data）保留在 review 命令中硬编码 —— 它们基于文件模式触发，而不是配置。

## 实施计划

### 第一阶段：重写 setup.md

**文件：** `plugins/compound-engineering/commands/setup.md`
**从：** 486 行 → **到：** ~60 行

设置命令应该：

- [x] 检测项目类型（Gemfile+Rails、tsconfig、pyproject.toml 等）
- [x] 检查 `.claude/compound-engineering.local.md` 是否已存在
- [x] 如果存在：显示当前配置，询问用户是否重新生成
- [x] 如果不存在：为检测到的类型创建带有智能默认值的 `.claude/compound-engineering.local.md`
- [x] 显示文件路径并告诉用户可以直接编辑
- [x] 没有向导，没有多步 AskUserQuestion 流程，没有修改循环

**按项目类型的默认智能体：**

| 类型 | review_agents | plan_review_agents |
|------|--------------|-------------------|
| Rails | kieran-rails-reviewer, dhh-rails-reviewer, code-simplicity-reviewer, security-sentinel, performance-oracle | kieran-rails-reviewer, code-simplicity-reviewer |
| Python | kieran-python-reviewer, code-simplicity-reviewer, security-sentinel, performance-oracle | kieran-python-reviewer, code-simplicity-reviewer |
| TypeScript | kieran-typescript-reviewer, code-simplicity-reviewer, security-sentinel, performance-oracle | kieran-typescript-reviewer, code-simplicity-reviewer |
| General | code-simplicity-reviewer, security-sentinel, performance-oracle | code-simplicity-reviewer, architecture-strategist |

### 第二阶段：更新 review.md

**文件：** `plugins/compound-engineering/commands/workflows/review.md`
**改动：** 将硬编码的智能体列表（第 64-81 行）替换为配置感知部分

在并行智能体部分之前添加（约 5 行）：

```markdown
#### 加载评审智能体

读取 `.claude/compound-engineering.local.md`（项目级）或 `~/.claude/compound-engineering.local.md`（全局级）。
如果找到，使用 YAML frontmatter 中的 `review_agents`。如果未找到，自动检测项目类型并使用默认值：
- Rails: kieran-rails-reviewer, dhh-rails-reviewer, code-simplicity-reviewer, security-sentinel, performance-oracle
- Python: kieran-python-reviewer, code-simplicity-reviewer, security-sentinel, performance-oracle
- TypeScript: kieran-typescript-reviewer, code-simplicity-reviewer, security-sentinel, performance-oracle
- General: code-simplicity-reviewer, security-sentinel, performance-oracle

使用 Task 工具并行运行所有评审智能体。
```

**保留条件智能体硬编码** —— 它们基于文件模式触发（db/migrate、*.ts 等），而不是用户偏好。这是正确的行为。

**添加 `schema-drift-detector` 作为条件智能体** —— 目前作为智能体存在但没有接入任何命令。将其添加到 migrations 条件块：

```markdown
**MIGRATIONS: 如果 PR 包含数据库迁移或 schema.rb 变更：**

- Task schema-drift-detector(PR content) - 检测无关的 schema.rb 变更（优先运行）
- Task data-migration-expert(PR content) - 验证 ID 映射、回滚安全
- Task deployment-verification-agent(PR content) - 部署 Go/No-Go 检查清单

**运行时机：** PR 包含 `db/migrate/*.rb` 或 `db/schema.rb`
```

`schema-drift-detector` 应该优先运行，按照它自己的文档 —— 在其他数据库评审智能体在无关变更上浪费时间之前捕获漂移。

### 第三阶段：更新 work.md

**文件：** `plugins/compound-engineering/commands/workflows/work.md`
**改动：** 替换 "Consider Reviewer Agents" 部分中的硬编码智能体列表（第 180-193 行）

替换为：

```markdown
如果需要评审智能体，从 `.claude/compound-engineering.local.md` frontmatter 中读取（`review_agents`）。
如果没有配置，使用适合项目的默认值。使用 Task 工具并行运行。
```

### 第四阶段：更新 compound.md

**文件：** `plugins/compound-engineering/commands/workflows/compound.md`
**改动：** 更新第三阶段 "Optional Enhancement"（第 92-98 行）和 "Applicable Specialized Agents" 部分（第 214-234 行）

compound.md 中的专业智能体是基于问题类型的（performance → performance-oracle、security → security-sentinel）。这些应该保持硬编码 —— 它们不是 "评审智能体"，而是由问题类别触发的领域专家。不需要配置。

**唯一改动：** 添加一条说明，告知用户可以通过 `/compound-engineering-setup` 自定义评审智能体，但不要在这里添加配置读取逻辑。

## 验收标准

- [ ] `setup.md` 少于 80 行
- [ ] 运行 `/compound-engineering-setup` 会创建带有正确默认值的 `.claude/compound-engineering.local.md`
- [ ] 当配置已存在时运行 `/compound-engineering-setup` 会显示当前配置并在覆盖前询问
- [ ] `/workflows:review` 在存在时从 `.local.md` 读取智能体
- [ ] `/workflows:review` 在没有配置时回退到自动检测的默认值
- [ ] `/workflows:work` 在存在时从 `.local.md` 读取智能体
- [ ] `compound.md` 除了引用设置命令外保持不变
- [ ] 没有 JSON 配置文件 —— 只有 `.local.md`
- [ ] 配置文件是可选的 —— 没有它一切也能正常工作
- [ ] 条件智能体（migrations、frontend、architecture、data）保留在 review.md 中硬编码

### 第五阶段：结构性清理

**5a. 删除 `technical_review.md`**

`commands/technical_review.md` 是一个单行命令（`Have @agent-dhh-rails-reviewer @agent-kieran-rails-reviewer @agent-code-simplicity-reviewer review...`），带有 `disable-model-invocation: true`。它重复了 `/plan_review` skill。删除它。

- [x] 删除 `plugins/compound-engineering/commands/technical_review.md`

**5b. 为 `setup.md` 添加 `disable-model-invocation: true`**

设置命令是刻意的 —— 用户显式运行它。它不应该被自动调用。

- [x] 在 `setup.md` frontmatter 中添加 `disable-model-invocation: true`

**5c. 更新组件数量**

改动后：29 个智能体、24 个命令（25 - 1 删除 technical_review）、18 个 skill、1 个 MCP。

等等 —— 添加 setup.md 并删除 technical_review.md 后：25 - 1 = 24。与 main 相同。改动后验证实际数量。

- [x] 使用正确数量更新 `plugin.json` 描述
- [x] 使用正确数量更新 `marketplace.json` 描述
- [x] 更新 `README.md` 组件数量表

**5d. 更新 CHANGELOG.md**

- [x] 为 v2.32.0 添加条目，记录：设置支持、schema-drift-detector 接入、technical_review 移除

## 验收标准

- [ ] `setup.md` 少于 80 行
- [ ] `setup.md` 有 `disable-model-invocation: true`
- [ ] 运行 `/compound-engineering-setup` 会创建带有正确默认值的 `.claude/compound-engineering.local.md`
- [ ] 当配置已存在时运行 `/compound-engineering-setup` 会显示当前配置并在覆盖前询问
- [ ] `/workflows:review` 在存在时从 `.local.md` 读取智能体
- [ ] `/workflows:review` 在没有配置时回退到自动检测的默认值
- [ ] `/workflows:review` 对包含 migrations 或 schema.rb 的 PR 运行 `schema-drift-detector`
- [ ] `/workflows:work` 在存在时从 `.local.md` 读取智能体
- [ ] `compound.md` 除了引用设置命令外保持不变
- [ ] `technical_review.md` 已删除
- [ ] 没有 JSON 配置文件 —— 只有 `.local.md`
- [ ] 配置文件是可选的 —— 没有它一切也能正常工作
- [ ] 条件智能体（migrations、frontend、architecture、data）保留在 review.md 中硬编码
- [ ] 组件数量在 plugin.json、marketplace.json 和 README.md 中一致

## 我们不做什么

- 没有多步向导（用户直接编辑文件）
- 没有自定义智能体发现（用户将智能体名称添加到 YAML 列表）
- 没有 `conditionalAgents` 配置（保留按文件模式硬编码）
- 没有 `options` 对象（agentNative、parallelReviews —— 不需要）
- 没有命令中的全局与项目区分（只检查两个路径）
- 没有跨命令重复的配置加载样板代码
