---
title: 减少 compound-engineering 插件上下文 token 使用
type: refactor
date: 2026-02-08
---

# 减少 compound-engineering 插件上下文 Token 使用

## 概述

compound-engineering 插件的**默认上下文预算溢出了约 3 倍**，导致 Claude Code 静默丢弃组件。该插件在始终加载的描述中消耗了约 50,500 个字符，而默认预算为 16,000 个字符（上下文窗口的 2%）。这意味着 Claude 在会话期间根本不知道某些智能体/skill 的存在。

## 问题陈述

### 上下文加载机制

Claude Code 对插件内容使用渐进式披露：

| 级别 | 加载内容 | 时机 |
|------|---------|------|
| **始终在上下文中** | skill、命令和智能体的 `description` frontmatter | 会话启动时（除非 `disable-model-invocation: true`） |
| **调用时** | 完整 SKILL.md / 命令正文 / 智能体正文 | 触发时 |
| **按需** | skill 目录中的参考文件 | Claude 读取它们时 |

所有描述的总预算为**上下文窗口的 2%**（回退约 16,000 字符）。超出时，组件会被**静默排除**。

### 当前状态：预算的 316%

| 组件 | 数量 | 始终加载字符数 | 占 16K 预算比例 |
|------|------:|----------------:|----------------:|
| 智能体描述 | 29 | ~41,400 | 259% |
| skill 描述 | 16 | ~5,450 | 34% |
| 命令描述 | 24 | ~3,700 | 23% |
| **总计** | **69** | **~50,500** | **316%** |

### 根本原因：臃肿的智能体描述

智能体的 `description` 字段包含完整的 `<example>` 块，带有用户/助手对话。这些示例属于智能体正文（系统提示词），而不是描述。描述的唯一工作是**发现** —— 帮助 Claude 决定是否委托。

问题示例：

- `design-iterator.md`：描述中有 2,488 个字符（应该是 ~200）
- `spec-flow-analyzer.md`：描述中有 2,289 个字符
- `security-sentinel.md`：描述中有 1,986 个字符
- `kieran-rails-reviewer.md`：描述中有 1,822 个字符
- 平均智能体描述：~1,400 个字符（应该是 100-250）

与 Anthropic 官方示例的 100-200 字符对比：

```yaml
# 官方（140 字符）
description: Expert code review specialist. Proactively reviews code for quality, security, and maintainability. Use immediately after writing or modifying code.

# 当前插件（1,822 字符）
description: "Use this agent when you need to review Rails code changes with an extremely high quality bar...\n\nExamples:\n- <example>\n  Context: The user has just implemented..."
```

### 次要原因：手动命令没有 `disable-model-invocation`

零个命令设置了 `disable-model-invocation: true`。像 `/deploy-docs`、`/lfg`、`/slfg`、`/triage`、`/feature-video`、`/test-browser`、`/xcode-test` 这样的手动工作流带有副作用。它们的描述不必要地消耗预算。

官方文档明确指出：
> 为带有副作用的工作流使用 `disable-model-invocation: true`：`/deploy`、`/commit`、`/triage-prs`。你不希望 Claude 因为你的代码看起来就绪了就决定部署。

---

## 建议方案

三项改动，按影响排序：

### 第一阶段：精简智能体描述（节省 ~35,600 字符）

对所有 29 个智能体：将 `<example>` 块从 `description` 字段移到智能体正文 markdown 中。保持描述为 1-2 句话（100-250 字符）。

**之前**（智能体 frontmatter）：
```yaml
---
name: kieran-rails-reviewer
description: "Use this agent when you need to review Rails code changes with an extremely high quality bar. This agent should be invoked after implementing features, modifying existing code, or creating new Rails components. The agent applies Kieran's strict Rails conventions and taste preferences to ensure code meets exceptional standards.\n\nExamples:\n- <example>\n  Context: The user has just implemented a new controller action with turbo streams.\n  user: \"I've added a new update action to the posts controller\"\n  ..."
---

Detailed system prompt...
```

**之后**（智能体 frontmatter）：
```yaml
---
name: kieran-rails-reviewer
description: Review Rails code with Kieran's strict conventions. Use after implementing features, modifying code, or creating new Rails components.
---

<examples>
<example>
Context: The user has just implemented a new controller action with turbo streams.
user: "I've added a new update action to the posts controller"
...
</example>
</examples>

Detailed system prompt...
```

示例移入正文（仅在智能体实际调用时加载）。

**影响：** ~41,400 字符 → ~5,800 字符（减少 86%）

### 第二阶段：为手动命令添加 `disable-model-invocation: true`（节省 ~3,100 字符）

应该仅由用户显式调用的命令：

| 命令 | 原因 |
|------|------|
| `/deploy-docs` | 副作用：部署 |
| `/release-docs` | 副作用：重新生成文档 |
| `/changelog` | 副作用：生成变更日志 |
| `/lfg` | 副作用：自主工作流 |
| `/slfg` | 副作用：群体工作流 |
| `/triage` | 副作用：分类发现 |
| `/resolve_parallel` | 副作用：解析 TODO |
| `/resolve_todo_parallel` | 副作用：解析 todo |
| `/resolve_pr_parallel` | 副作用：解析 PR 评论 |
| `/feature-video` | 副作用：录制视频 |
| `/test-browser` | 副作用：运行浏览器测试 |
| `/xcode-test` | 副作用：构建/测试 iOS |
| `/reproduce-bug` | 副作用：运行复现 |
| `/report-bug` | 副作用：创建 bug 报告 |
| `/agent-native-audit` | 副作用：运行审计 |
| `/heal-skill` | 副作用：修改 skill 文件 |
| `/generate_command` | 副作用：创建文件 |
| `/create-agent-skill` | 副作用：创建文件 |

保留这些**不**带标志（Claude 应该知道它们）：
- `/workflows:plan` —— Claude 可能会建议计划
- `/workflows:work` —— Claude 可能会建议开始工作
- `/workflows:review` —— Claude 可能会建议评审
- `/workflows:brainstorm` —— Claude 可能会建议头脑风暴
- `/workflows:compound` —— Claude 可能会建议记录
- `/deepen-plan` —— Claude 可能会建议深化计划

**影响：** ~3,700 字符 → ~600 字符用于上下文中的命令

### 第三阶段：为手动 skill 添加 `disable-model-invocation: true`（节省 ~1,000 字符）

手动工作流的 skill：

| skill | 原因 |
|-------|------|
| `skill-creator` | 仅手动调用 |
| `orchestrating-swarms` | 仅手动调用 |
| `git-worktree` | 仅手动调用 |
| `resolve-pr-parallel` | 副作用 |
| `compound-docs` | 仅手动调用 |
| `file-todos` | 仅手动调用 |

保留不带标志（Claude 应该自动调用）：
- `dhh-rails-style` —— Claude 在写 Rails 代码时应该使用
- `frontend-design` —— Claude 在构建 UI 时应该使用
- `brainstorming` —— Claude 在实施前应该建议
- `agent-browser` —— Claude 应该用于浏览器任务
- `gemini-imagegen` —— Claude 应该用于图像生成
- `create-agent-skills` —— Claude 在创建 skill 时应该使用
- `every-style-editor` —— Claude 应该用于编辑
- `dspy-ruby` —— Claude 应该用于 DSPy.rb
- `agent-native-architecture` —— Claude 应该用于智能体原生设计
- `andrew-kane-gem-writer` —— Claude 应该用于 gem 编写
- `rclone` —— Claude 应该用于云上传
- `document-review` —— Claude 应该用于文档评审

**影响：** ~5,450 字符 → ~4,000 字符用于上下文中的 skill

---

## 预期结果

| 组件 | 之前（字符） | 之后（字符） | 减少 |
|------|-------------:|-------------:|------:|
| 智能体描述 | ~41,400 | ~5,800 | -86% |
| 命令描述 | ~3,700 | ~600 | -84% |
| skill 描述 | ~5,450 | ~4,000 | -27% |
| **总计** | **~50,500** | **~10,400** | **-79%** |
| **占 16K 预算比例** | **316%** | **65%** | -- |

从预算的 316%（组件静默丢弃）到预算的 65%（有增长空间）。

---

## 验收标准

- [x] 所有 29 个智能体描述字段少于 250 个字符
- [x] 所有 `<example>` 块从描述移到智能体正文
- [x] 18 个手动命令有 `disable-model-invocation: true`
- [x] 6 个手动 skill 有 `disable-model-invocation: true`
- [x] 始终加载的描述内容总计少于 16,000 个字符
- [ ] 运行 `/context` 验证没有 "excluded skills" 警告
- [x] 所有智能体仍然正常工作（示例在正文中，没有丢失）
- [x] 所有命令仍然可以通过 `/command-name` 调用
- [x] 更新 plugin.json 和 marketplace.json 中的插件版本
- [x] 更新 CHANGELOG.md

## 实施说明

- 智能体示例应该在正文中使用 `<examples><example>...</example></examples>` 标签 —— Claude 原生理解这些
- 描述格式："[它做什么]。在 [何时/触发条件] 时使用。" —— 最多两句话
- 115 词的 `lint` 智能体展示了精简智能体效果很好
- 改动后用 `claude --plugin-dir ./plugins/compound-engineering` 测试
- `SLASH_COMMAND_TOOL_CHAR_BUDGET` 环境变量可以覆盖默认预算用于测试

## 参考

- [Skills docs](https://code.claude.com/docs/en/skills) —— "Skill descriptions are loaded into context... If you have many skills, they may exceed the character budget"
- [Subagents docs](https://code.claude.com/docs/en/sub-agents) —— description field used for automatic delegation
- [Skills troubleshooting](https://code.claude.com/docs/en/skills#claude-doesnt-see-all-my-skills) —— "The budget scales dynamically at 2% of the context window, with a fallback of 16,000 characters"
